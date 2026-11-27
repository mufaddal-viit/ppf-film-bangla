import 'server-only';
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';
import { fitText, isPdfText, toPdfText } from './text';

/** Everything printed on the card, already looked up. Built by `loadWarrantyCard`. */
export type WarrantyCardData = {
  warrantyNumber: string;
  status: 'valid' | 'expired' | 'voided';
  installedAt: Date;
  warrantyExpiresAt: Date;
  area: string;
  metresUsed: number;
  installer: string;
  businessName: string;
  businessPhone: string;
  businessAddress: string;
  /** Public page where anyone can check the warranty status. */
  verifyUrl: string;
  /** PNG bytes of the business logo. */
  logoBytes?: Uint8Array;
  customerName: string;
  customerPhone: string;
  vehicle: { make: string; model: string; year?: number; plate?: string } | null;
  /** e.g. "Fossil PPF (Gloss)". */
  product: string;
  warrantyYears: number | null;
  vendorShopName: string;
  lotNumber: string;
};

const FORMAT_DATE = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

const STATUS: Record<WarrantyCardData['status'], { label: string; color: RGB }> = {
  valid: { label: 'VALID', color: rgb(0.1, 0.55, 0.2) },
  expired: { label: 'EXPIRED', color: rgb(0.7, 0.5, 0.0) },
  voided: { label: 'VOIDED', color: rgb(0.6, 0.1, 0.1) },
};

/** True when some text on the card had characters the font cannot print (they print as "?"). */
export function hasUnprintableText(data: WarrantyCardData): boolean {
  const vehicle = data.vehicle ? [data.vehicle.make, data.vehicle.model, data.vehicle.plate ?? ''] : [];
  return ![data.customerName, data.area, data.installer, data.product, data.vendorShopName, data.lotNumber, ...vehicle]
    .map(String)
    .every(isPdfText);
}

/**
 * Generates a warranty card PDF (A4 landscape, single page). Every value is sanitised and kept
 * inside its box, so whatever is stored in the database the card renders on one page.
 */
export async function generateWarrantyCardPdf(data: WarrantyCardData): Promise<Uint8Array> {
  const { pdf, logoWidth } = await startDocument(data.logoBytes);
  pdf.setTitle(`Warranty certificate ${toPdfText(data.warrantyNumber)}`);
  pdf.setProducer(toPdfText(data.businessName));
  const page = pdf.getPage(0);
  const { width, height } = page.getSize();

  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);

  const dark = rgb(0.1, 0.1, 0.1);
  const muted = rgb(0.35, 0.35, 0.35);
  const accent = rgb(0.08, 0.45, 0.72);
  const border = rgb(0.82, 0.82, 0.82);

  const margin = MARGIN;
  const contentWidth = width - 2 * margin;
  let y = height - margin;

  // --- Border ---
  page.drawRectangle({
    x: 20,
    y: 20,
    width: width - 40,
    height: height - 40,
    borderColor: border,
    borderWidth: 1.5,
  });

  // --- Warranty number and status, top-right (drawn first so the header knows how much room is left) ---
  const wnText = toPdfText(data.warrantyNumber);
  const wnWidth = bold.widthOfTextAtSize(wnText, 14);
  page.drawText(wnText, { x: width - margin - wnWidth, y: height - margin, size: 14, font: bold, color: accent });

  const status = STATUS[data.status];
  const stWidth = bold.widthOfTextAtSize(status.label, 12);
  page.drawText(status.label, {
    x: width - margin - stWidth,
    y: height - margin - 22,
    size: 12,
    font: bold,
    color: status.color,
  });

  // --- Header (the logo is already on the page, see startDocument) ---
  const headerTextX = logoWidth ? MARGIN + logoWidth + 10 : MARGIN;
  drawFitted(page, data.businessName.toUpperCase(), {
    x: headerTextX,
    y,
    font: bold,
    color: accent,
    size: 22,
    minSize: 14,
    maxWidth: width - margin - Math.max(wnWidth, stWidth) - 20 - headerTextX,
    maxLines: 1,
  });
  y -= 28;

  page.drawText('WARRANTY CERTIFICATE', {
    x: margin,
    y,
    size: 16,
    font: bold,
    color: dark,
  });

  y -= 16;

  // --- Divider ---
  page.drawLine({
    start: { x: margin, y },
    end: { x: width - margin, y },
    thickness: 1,
    color: border,
  });
  y -= 30;

  // --- Two-column layout ---
  const col1x = margin;
  const col2x = width / 2 + 20;
  const colWidth = width / 2 - margin - 20;
  const labelSize = 9;
  const valueSize = 11;
  const lineHeight = 18;

  function drawField(label: string, value: string, x: number, currentY: number): number {
    page.drawText(label.toUpperCase(), { x, y: currentY, size: labelSize, font: bold, color: muted });
    const lines = drawFitted(page, value || '—', {
      x,
      y: currentY - 14,
      font: regular,
      color: dark,
      size: valueSize,
      minSize: 8,
      maxWidth: colWidth,
      maxLines: 2,
    });
    // Wrapped values are drawn at minSize with minSize + 2 between lines.
    return currentY - lineHeight - 18 - (lines - 1) * 10;
  }

  // Left column
  let leftY = y;
  leftY = drawField('Customer', data.customerName, col1x, leftY);
  leftY = drawField('Phone', data.customerPhone, col1x, leftY);
  if (data.vehicle) {
    const vehicleStr = [data.vehicle.make, data.vehicle.model, data.vehicle.year].filter(Boolean).join(' ');
    leftY = drawField('Vehicle', vehicleStr, col1x, leftY);
    if (data.vehicle.plate) {
      leftY = drawField('Plate number', data.vehicle.plate, col1x, leftY);
    }
  }
  leftY = drawField('Area protected', data.area, col1x, leftY);
  drawField('Film used', `${data.metresUsed} ${data.metresUsed === 1 ? 'metre' : 'metres'}`, col1x, leftY);

  // Right column
  let rightY = y;
  rightY = drawField('Product', data.product, col2x, rightY);
  rightY = drawField(
    'Warranty period',
    data.warrantyYears === null ? '' : `${data.warrantyYears} ${data.warrantyYears === 1 ? 'year' : 'years'}`,
    col2x,
    rightY,
  );
  rightY = drawField('Installation date', FORMAT_DATE.format(data.installedAt), col2x, rightY);
  rightY = drawField('Warranty expires', FORMAT_DATE.format(data.warrantyExpiresAt), col2x, rightY);
  rightY = drawField('Installer', data.installer, col2x, rightY);
  rightY = drawField('Installation shop', data.vendorShopName, col2x, rightY);
  drawField('Roll LOT number', data.lotNumber, col2x, rightY);

  // --- Footer ---
  const footerY = 50;
  page.drawLine({
    start: { x: margin, y: footerY + 20 },
    end: { x: width - margin, y: footerY + 20 },
    thickness: 0.5,
    color: border,
  });

  const footer = { font: regular, color: muted, size: 8, minSize: 6, maxWidth: contentWidth, maxLines: 1 };
  drawFitted(page, `${data.businessName} · ${data.businessPhone} · ${data.businessAddress}`, {
    ...footer,
    x: margin,
    y: footerY,
  });
  drawFitted(page, `Verify this warranty at ${data.verifyUrl}`, { ...footer, x: margin, y: footerY - 12 });

  return pdf.save();
}

const PAGE_SIZE: [number, number] = [841.89, 595.28]; // A4 landscape, in points
const MARGIN = 50;
const LOGO_HEIGHT = 32;

type Base = { bytes: Uint8Array; logoWidth: number } | null;
/** One base document per logo. Keyed by the bytes object, which getLogoBytes() caches. */
const bases = new WeakMap<Uint8Array, Promise<Base>>();

/**
 * Decoding and re-compressing the PNG logo is about 95% of the work of a card (~50 ms against
 * ~3 ms), so it is done once: a blank page with the logo is saved, and each card starts from a
 * copy of it. Loading that copy does not decode the image again.
 */
async function startDocument(logo?: Uint8Array): Promise<{ pdf: PDFDocument; logoWidth: number }> {
  let base = logo && bases.get(logo);
  if (logo && !base) {
    base = buildBase(logo);
    bases.set(logo, base);
  }
  const ready = base ? await base : null;
  if (!ready) {
    const pdf = await PDFDocument.create();
    pdf.addPage(PAGE_SIZE);
    return { pdf, logoWidth: 0 };
  }
  return { pdf: await PDFDocument.load(ready.bytes), logoWidth: ready.logoWidth };
}

async function buildBase(logo: Uint8Array): Promise<Base> {
  try {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage(PAGE_SIZE);
    const image = await pdf.embedPng(logo);
    const logoWidth = (image.width / image.height) * LOGO_HEIGHT;
    const top = PAGE_SIZE[1] - MARGIN;
    page.drawImage(image, { x: MARGIN, y: top - LOGO_HEIGHT + 8, width: logoWidth, height: LOGO_HEIGHT });
    return { bytes: await pdf.save(), logoWidth };
  } catch {
    return null; // Not a usable PNG: cards are drawn without a logo.
  }
}

type DrawOptions = {
  x: number;
  y: number;
  font: PDFFont;
  color: RGB;
  size: number;
  minSize: number;
  maxWidth: number;
  maxLines: number;
};

/** Sanitises and fits `value`, draws it top line first, and returns the number of lines drawn. */
function drawFitted(page: PDFPage, value: string, { x, y, font, color, ...fit }: DrawOptions): number {
  const { lines, size } = fitText(font, toPdfText(value), fit);
  lines.forEach((line, i) => page.drawText(line, { x, y: y - i * (size + 2), size, font, color }));
  return lines.length;
}
