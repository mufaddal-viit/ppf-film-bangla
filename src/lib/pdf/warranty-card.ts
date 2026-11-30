import 'server-only';
import {
  LineCapStyle,
  PDFDocument,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setCharacterSpacing,
  StandardFonts,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib';
import QRCode from 'qrcode';
import { fitText, isPdfText, toPdfText } from './text';

/**
 * The warranty card: A4 portrait, one page. Drawn with pdf-lib to the design in
 * templates/warranty-card.html (header with logo, brand name and QR code; warranty ID; owner,
 * vehicle, shop and product sections; notes; vehicle photo). The sections share the page's spare
 * height, so the card fills the page whatever its content, and every value is sanitised and kept
 * inside its column, so whatever is stored the card stays on one page.
 */

/** Change whenever the drawing changes: stored cards made by an older layout are then replaced. */
export const CARD_LAYOUT_VERSION = 'card-v3';

/** Everything printed on the card, already looked up. Built by `loadWarrantyCard`. */
export type WarrantyCardData = {
  warrantyNumber: string;
  status: 'valid' | 'expired' | 'voided';
  installedAt: Date;
  warrantyExpiresAt: Date;
  /** Public page where anyone can check the warranty status; the QR code opens it. */
  verifyUrl: string;
  businessName: string;
  /** PNG bytes of the business logo. */
  logoBytes?: Uint8Array;
  customer: { name: string; email: string; phone: string };
  vehicle: { make: string; model: string; year?: number; trim?: string; vin?: string; plate?: string } | null;
  shop: { name: string; installer: string; email: string; phone: string; address: string };
  product: { name: string; finish: string } | null;
  lotNumber: string;
  hiddenTag: string;
  /** The area covered, e.g. "Full front". */
  coverage: string;
  /** The roll width is known only for a vendor installation. */
  film: { metresUsed: number; widthCm?: number };
  notes: string;
  /** Storage key of the vehicle photo; the photo itself is passed to the renderer. */
  vehiclePhotoKey?: string;
};

// ---------------------------------------------------------------- page geometry (points)
const MM = 72 / 25.4;
const PAGE = { width: 595.28, height: 841.89 }; // A4 portrait
const PAD_X = 11 * MM;
const CONTENT_WIDTH = PAGE.width - 2 * PAD_X;
const HEADER_HEIGHT = 27 * MM;
const LOGO_BOX = { width: 50 * MM, height: 10 * MM };
const QR_BOX = 23 * MM;
const PHOTO = { width: 64 * MM, height: 40 * MM };

const SECTION_PAD_Y = 3.2 * MM;
const TITLE = { size: 10.5, height: 10.5 * 1.2, gap: 2 * MM };
const FIELD = { labelSize: 10, labelHeight: 12, gap: 0.8 * MM, valueSize: 10, minSize: 8, leading: 1.4 };
const GRID = { columnGap: 8 * MM, rowGap: 2.6 * MM };
const NOTES = { padTop: 2.5 * MM, padBottom: 3 * MM, padX: 5 * MM, minHeight: 16 * MM, size: 9.5, maxLines: 3 };

const COLOR = {
  accent: rgb(0.702, 0.149, 0.176),
  ink: rgb(0.122, 0.161, 0.216),
  inkSoft: rgb(0.294, 0.333, 0.388),
  muted: rgb(0.612, 0.639, 0.686),
  rule: rgb(0.827, 0.847, 0.871),
  headerBg: rgb(0.965, 0.969, 0.976),
  headerRule: rgb(0.294, 0.333, 0.388),
  white: rgb(1, 1, 1),
};

const STATUS = {
  valid: { label: 'VALID', color: rgb(0.1, 0.55, 0.2), tint: rgb(0.9, 0.96, 0.91) },
  expired: { label: 'EXPIRED', color: rgb(0.65, 0.42, 0.0), tint: rgb(0.99, 0.95, 0.86) },
  voided: { label: 'VOID', color: rgb(0.7, 0.12, 0.12), tint: rgb(0.99, 0.91, 0.91) },
} as const;

/** Dates print as the calendar day they were entered for (stored as midnight UTC). */
const isoDate = (date: Date) => date.toISOString().slice(0, 10);
const trimNumber = (value: number) => String(Number(value.toFixed(2)));

/** True when some text on the card had characters the font cannot print (they print as "?"). */
export function hasUnprintableText(data: WarrantyCardData): boolean {
  const { customer, vehicle, shop, product } = data;
  return ![
    customer.name,
    customer.email,
    ...(vehicle ? [vehicle.make, vehicle.model, vehicle.trim ?? '', vehicle.vin ?? '', vehicle.plate ?? ''] : []),
    shop.name,
    shop.installer,
    shop.email,
    shop.address,
    ...(product ? [product.name, product.finish] : []),
    data.lotNumber,
    data.hiddenTag,
    data.coverage,
    data.notes,
  ]
    .map(String)
    .every(isPdfText);
}

/**
 * Generates the warranty card. `photo` is the vehicle photo already cropped for the frame
 * (see cardPhoto in lib/storage/vehicle-photo); without it the photo section is left out.
 */
export async function generateWarrantyCardPdf(data: WarrantyCardData, photo?: Uint8Array): Promise<Uint8Array> {
  const pdf = await startDocument(data.logoBytes);
  pdf.setTitle(`Warranty card ${toPdfText(data.warrantyNumber)}`);
  pdf.setProducer(toPdfText(data.businessName));
  const page = pdf.getPage(0);
  const fonts = {
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
    regular: await pdf.embedFont(StandardFonts.Helvetica),
  };

  drawHeaderCentre(page, fonts.bold, data.businessName);
  drawQrCode(page, data.verifyUrl);
  const sectionsTop = drawWarrantyId(page, fonts.bold, data);

  const photoImage = photo ? await pdf.embedJpg(photo).catch(() => null) : null;
  const sections = buildSections(page, fonts, data, photoImage);

  // The sections share whatever height is left, half above and half below their content.
  const total = sections.reduce((sum, section) => sum + section.height, 0);
  const extra = Math.max(0, (sectionsTop - total) / sections.length);
  let top = sectionsTop;
  sections.forEach((section, index) => {
    section.draw(top - extra / 2);
    top -= section.height + extra;
    if (index < sections.length - 1) dottedRule(page, top);
  });

  return pdf.save();
}

// ---------------------------------------------------------------- header

type Base = { bytes: Uint8Array } | null;
/** One base document per logo. Keyed by the bytes object, which getLogoBytes() caches. */
const bases = new WeakMap<Uint8Array, Promise<Base>>();

/**
 * Decoding and re-compressing the PNG logo is most of the work of a card, so it is done once: a
 * page with the header band and the logo is saved, and each card starts from a copy of it.
 * Loading that copy does not decode the image again.
 */
async function startDocument(logo?: Uint8Array): Promise<PDFDocument> {
  let base = logo && bases.get(logo);
  if (logo && !base) {
    base = buildBase(logo);
    bases.set(logo, base);
  }
  const ready = base ? await base : null;
  if (ready) return PDFDocument.load(ready.bytes);
  const pdf = await PDFDocument.create();
  drawHeaderBand(pdf.addPage([PAGE.width, PAGE.height]));
  return pdf;
}

async function buildBase(logo: Uint8Array): Promise<Base> {
  try {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([PAGE.width, PAGE.height]);
    drawHeaderBand(page);
    const image = await pdf.embedPng(logo);
    const scale = Math.min(LOGO_BOX.width / image.width, LOGO_BOX.height / image.height);
    const height = image.height * scale;
    page.drawImage(image, {
      x: PAD_X,
      y: PAGE.height - HEADER_HEIGHT / 2 - height / 2,
      width: image.width * scale,
      height,
    });
    return { bytes: await pdf.save() };
  } catch {
    return null; // Not a usable PNG: cards are drawn without a logo.
  }
}

function drawHeaderBand(page: PDFPage) {
  const bottom = PAGE.height - HEADER_HEIGHT;
  page.drawRectangle({ x: 0, y: bottom, width: PAGE.width, height: HEADER_HEIGHT, color: COLOR.headerBg });
  page.drawLine({
    start: { x: 0, y: bottom },
    end: { x: PAGE.width, y: bottom },
    thickness: 1.1,
    color: COLOR.headerRule,
  });
}

/** The brand name (e.g. PHANTOM PPF) as a wordmark, centred between the logo and the QR code. */
function drawHeaderCentre(page: PDFPage, font: PDFFont, name: string) {
  const left = PAD_X + LOGO_BOX.width + 6 * MM;
  const right = PAGE.width - PAD_X - QR_BOX - 6 * MM;
  const centre = PAGE.width / 2;
  const maxWidth = 2 * Math.min(centre - left, right - centre);
  const { lines, size } = fitText(font, toPdfText(name).toUpperCase(), {
    size: 22,
    minSize: 11,
    maxWidth,
    maxLines: 2,
  });
  const leading = size * 1.15;
  const middle = PAGE.height - HEADER_HEIGHT / 2;
  lines.forEach((line, i) => {
    const baseline = middle + ((lines.length - 1) / 2 - i) * leading - size * 0.36;
    page.drawText(line, {
      x: centre - font.widthOfTextAtSize(line, size) / 2,
      y: baseline,
      size,
      font,
      color: COLOR.ink,
    });
  });
}

/** QR code of the public verify page, drawn as vector squares (sharp at any zoom, tiny file). */
function drawQrCode(page: PDFPage, url: string) {
  const x = PAGE.width - PAD_X - QR_BOX;
  const y = PAGE.height - HEADER_HEIGHT / 2 - QR_BOX / 2;
  page.drawRectangle({ x, y, width: QR_BOX, height: QR_BOX, color: COLOR.white });

  let modules: QRCode.BitMatrix;
  try {
    modules = QRCode.create(url, { errorCorrectionLevel: 'M' }).modules;
  } catch {
    return; // A URL too long for a QR code: the box stays empty rather than failing the card.
  }
  const inner = QR_BOX - 2 * 1.2 * MM;
  const cell = inner / modules.size;
  const top = y + QR_BOX - 1.2 * MM;
  for (let row = 0; row < modules.size; row++) {
    // One rectangle per run of dark modules keeps the drawing small.
    for (let col = 0; col < modules.size; col++) {
      if (!modules.get(row, col)) continue;
      let end = col;
      while (end + 1 < modules.size && modules.get(row, end + 1)) end++;
      page.drawRectangle({
        x: x + 1.2 * MM + col * cell,
        y: top - (row + 1) * cell,
        width: (end - col + 1) * cell + 0.05, // a hair wider, so runs never show seams
        height: cell + 0.05,
        color: rgb(0, 0, 0),
      });
      col = end;
    }
  }
}

/** "WARRANTY ID: ..." letter-spaced, with the status badge on the right. Returns where sections start. */
function drawWarrantyId(page: PDFPage, font: PDFFont, data: WarrantyCardData): number {
  const size = 12;
  const lineTop = PAGE.height - HEADER_HEIGHT - 3 * MM;
  const baseline = lineTop - size * 1.2 + size * 0.25;

  const status = STATUS[data.status];
  const badgeSize = 8;
  const badgePadX = 2 * MM;
  const badgeWidth = font.widthOfTextAtSize(status.label, badgeSize) + 2 * badgePadX + status.label.length * 0.6;
  const badgeHeight = badgeSize + 2 * MM;
  const badgeX = PAGE.width - PAD_X - badgeWidth;
  const badgeY = baseline - (badgeHeight - size * 0.72) / 2;
  page.drawSvgPath(roundedRect(badgeWidth, badgeHeight, badgeHeight / 2), {
    x: badgeX,
    y: badgeY + badgeHeight,
    color: status.tint,
  });
  withCharacterSpacing(page, 0.6, () =>
    page.drawText(status.label, {
      x: badgeX + badgePadX,
      y: badgeY + (badgeHeight - badgeSize * 0.72) / 2,
      size: badgeSize,
      font,
      color: status.color,
    }),
  );

  const spacing = size * 0.28;
  const maxWidth = badgeX - 4 * MM - PAD_X;
  let text = `WARRANTY ID: ${toPdfText(data.warrantyNumber)}`.toUpperCase();
  const width = (value: string) => font.widthOfTextAtSize(value, size) + spacing * value.length;
  while (text.length > 1 && width(text) > maxWidth) text = text.slice(0, -1);
  withCharacterSpacing(page, spacing, () =>
    page.drawText(text, { x: PAD_X, y: baseline, size, font, color: COLOR.ink }),
  );

  return lineTop - size * 1.2 - 0.5 * MM;
}

function withCharacterSpacing(page: PDFPage, spacing: number, draw: () => void) {
  page.pushOperators(pushGraphicsState(), setCharacterSpacing(spacing));
  draw();
  page.pushOperators(popGraphicsState());
}

// ---------------------------------------------------------------- sections

type Fonts = { bold: PDFFont; regular: PDFFont };
type Section = { height: number; draw: (top: number) => void };
type FieldSpec = { label: string; value: string; span?: 1 | 2; maxLines?: number };

function buildSections(
  page: PDFPage,
  fonts: Fonts,
  data: WarrantyCardData,
  photo: Awaited<ReturnType<PDFDocument['embedJpg']>> | null,
): Section[] {
  const { customer, vehicle, shop, product, film } = data;
  const sections = [
    fieldSection(page, fonts, 'Car Owner', [
      { label: 'Full Name', value: customer.name },
      { label: 'Email', value: customer.email },
      { label: 'Phone Number', value: customer.phone },
    ]),
    fieldSection(page, fonts, 'Vehicle Details', [
      { label: 'Year', value: vehicle?.year ? String(vehicle.year) : '' },
      { label: 'Brand', value: vehicle?.make ?? '' },
      { label: 'Model', value: vehicle?.model ?? '' },
      { label: 'Trim', value: vehicle?.trim ?? '' },
      { label: 'VIN Number', value: vehicle?.vin ?? '' },
      { label: 'License Plate', value: vehicle?.plate ?? '' },
    ]),
    fieldSection(page, fonts, 'Installation Shop Details', [
      { label: 'Shop Name', value: shop.name },
      { label: 'Installer Name', value: shop.installer },
      { label: 'Email', value: shop.email },
      { label: 'Phone', value: shop.phone },
      { label: 'Address', value: shop.address, span: 2 },
    ]),
    fieldSection(
      page,
      fonts,
      'Product Details',
      [
        { label: 'Installation Date', value: isoDate(data.installedAt) },
        { label: 'Product Installed', value: product ? `${product.name} (${product.finish})` : '' },
        { label: 'LOT Number', value: data.lotNumber },
        { label: 'Hidden Tag', value: data.hiddenTag },
        { label: 'Coverage Period', value: `Until ${isoDate(data.warrantyExpiresAt)}` },
        {
          label: 'Size',
          value: film.widthCm
            ? `${trimNumber(film.widthCm)} cm x ${trimNumber(film.metresUsed)} m`
            : `${trimNumber(film.metresUsed)} m`,
        },
        { label: 'Coverage', value: data.coverage },
      ],
      { accentBar: true },
    ),
    notesSection(page, fonts, data.notes),
  ];
  if (photo) sections.push(photoSection(page, fonts, photo));
  return sections;
}

function sectionTitle(page: PDFPage, font: PDFFont, title: string, top: number, x = PAD_X) {
  page.drawText(title, {
    x,
    y: baseline(top, TITLE.height, TITLE.size),
    size: TITLE.size,
    font,
    color: COLOR.accent,
  });
}

/** Baseline that centres a line of capitals of `size` in a line box of `height` starting at `top`. */
const baseline = (top: number, height: number, size: number) => top - height / 2 - size * 0.36;

/** A titled three-column grid of label/value pairs. Values wrap (and shrink a little) to fit. */
function fieldSection(
  page: PDFPage,
  fonts: Fonts,
  title: string,
  fields: FieldSpec[],
  { accentBar = false } = {},
): Section {
  const indent = accentBar ? 5 * MM : 0;
  const columnWidth = (CONTENT_WIDTH - indent - 2 * GRID.columnGap) / 3;

  // Place fields into rows of three columns, then fit each value to its width.
  type Placed = FieldSpec & { column: number; lines: string[]; size: number; empty: boolean };
  const rows: Placed[][] = [];
  let row: Placed[] = [];
  let column = 0;
  for (const field of fields) {
    const span = field.span ?? 1;
    if (column + span > 3) {
      rows.push(row);
      row = [];
      column = 0;
    }
    const text = toPdfText(field.value);
    const fitted = fitWrapped(fonts.regular, text || '—', {
      size: FIELD.valueSize,
      minSize: FIELD.minSize,
      maxWidth: columnWidth * span + GRID.columnGap * (span - 1),
      maxLines: field.maxLines ?? 2,
    });
    row.push({ ...field, column, ...fitted, empty: !text });
    column += span;
  }
  if (row.length) rows.push(row);

  const fieldHeight = (f: Placed) => FIELD.labelHeight + FIELD.gap + f.lines.length * f.size * FIELD.leading;
  const rowHeights = rows.map((r) => Math.max(...r.map(fieldHeight)));
  const gridHeight = rowHeights.reduce((a, b) => a + b, 0) + GRID.rowGap * (rows.length - 1);
  const height = 2 * SECTION_PAD_Y + TITLE.height + TITLE.gap + gridHeight;

  return {
    height,
    draw(top) {
      let y = top - SECTION_PAD_Y;
      sectionTitle(page, fonts.bold, title, y);
      y -= TITLE.height + TITLE.gap;
      if (accentBar) {
        page.drawRectangle({ x: PAD_X, y: y - gridHeight, width: 1 * MM, height: gridHeight, color: COLOR.accent });
      }
      rows.forEach((r, i) => {
        for (const f of r) {
          const x = PAD_X + indent + f.column * (columnWidth + GRID.columnGap);
          page.drawText(f.label, {
            x,
            y: baseline(y, FIELD.labelHeight, FIELD.labelSize),
            size: FIELD.labelSize,
            font: fonts.bold,
            color: COLOR.ink,
          });
          const lineHeight = f.size * FIELD.leading;
          f.lines.forEach((line, n) => {
            page.drawText(line, {
              x,
              y: baseline(y - FIELD.labelHeight - FIELD.gap - n * lineHeight, lineHeight, f.size),
              size: f.size,
              font: fonts.regular,
              color: f.empty ? COLOR.muted : COLOR.inkSoft,
            });
          });
        }
        y -= rowHeights[i]! + GRID.rowGap;
      });
    },
  };
}

/** The dashed "Additional notes" box. Notes are limited to a few lines when they are entered. */
function notesSection(page: PDFPage, fonts: Fonts, notes: string): Section {
  const text = toPdfText(notes);
  const fitted = text
    ? fitWrapped(fonts.regular, text, {
        size: NOTES.size,
        minSize: FIELD.minSize,
        maxWidth: CONTENT_WIDTH - 2 * NOTES.padX,
        maxLines: NOTES.maxLines,
      })
    : { lines: [], size: NOTES.size };
  const lineHeight = fitted.size * 1.45;
  const boxHeight = Math.max(
    NOTES.minHeight,
    NOTES.padTop + TITLE.height + 1.2 * MM + fitted.lines.length * lineHeight + NOTES.padBottom,
  );

  return {
    height: 2 * SECTION_PAD_Y + boxHeight,
    draw(top) {
      const boxTop = top - SECTION_PAD_Y;
      page.drawSvgPath(roundedRect(CONTENT_WIDTH, boxHeight, 2 * MM), {
        x: PAD_X,
        y: boxTop,
        borderColor: COLOR.accent,
        borderWidth: 0.75,
        borderDashArray: [3, 2],
      });
      const x = PAD_X + NOTES.padX;
      let y = boxTop - NOTES.padTop;
      sectionTitle(page, fonts.bold, 'Additional Notes', y, x);
      y -= TITLE.height + 1.2 * MM;
      fitted.lines.forEach((line, n) => {
        page.drawText(line, {
          x,
          y: baseline(y - n * lineHeight, lineHeight, fitted.size),
          size: fitted.size,
          font: fonts.regular,
          color: COLOR.inkSoft,
        });
      });
    },
  };
}

function photoSection(page: PDFPage, fonts: Fonts, photo: Awaited<ReturnType<PDFDocument['embedJpg']>>): Section {
  return {
    height: 2 * SECTION_PAD_Y + TITLE.height + TITLE.gap + PHOTO.height,
    draw(top) {
      const y = top - SECTION_PAD_Y;
      sectionTitle(page, fonts.bold, 'Vehicle Photo', y);
      const imageTop = y - TITLE.height - TITLE.gap;
      page.drawImage(photo, { x: PAD_X, y: imageTop - PHOTO.height, width: PHOTO.width, height: PHOTO.height });
    },
  };
}

/**
 * Like fitText, but wraps before it shrinks, the way the HTML design does: a name that needs two
 * lines keeps its full size. Shrinks only when the text does not fit in `maxLines` lines.
 */
function fitWrapped(font: PDFFont, text: string, opts: Parameters<typeof fitText>[2]) {
  for (let size = opts.size; size >= opts.minSize; size -= 0.5) {
    const lines: string[] = [];
    let current = '';
    let fits = true;
    for (const word of text.split(' ')) {
      if (font.widthOfTextAtSize(word, size) > opts.maxWidth) {
        fits = false;
        break;
      }
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= opts.maxWidth) current = candidate;
      else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    if (fits && lines.length <= opts.maxLines) return { lines, size };
  }
  return fitText(font, text, opts); // too long even when small: wrapped and cut with an ellipsis
}

function dottedRule(page: PDFPage, y: number) {
  page.drawLine({
    start: { x: 0, y },
    end: { x: PAGE.width, y },
    thickness: 1.1,
    color: COLOR.rule,
    dashArray: [0.01, 2.6],
    lineCap: LineCapStyle.Round,
  });
}

/** SVG path of a rounded rectangle, drawn down and right from the point given to drawSvgPath. */
function roundedRect(width: number, height: number, radius: number): string {
  const r = Math.min(radius, width / 2, height / 2);
  return [
    `M ${r} 0 H ${width - r}`,
    `A ${r} ${r} 0 0 1 ${width} ${r} V ${height - r}`,
    `A ${r} ${r} 0 0 1 ${width - r} ${height} H ${r}`,
    `A ${r} ${r} 0 0 1 0 ${height - r} V ${r}`,
    `A ${r} ${r} 0 0 1 ${r} 0 Z`,
  ].join(' ');
}
