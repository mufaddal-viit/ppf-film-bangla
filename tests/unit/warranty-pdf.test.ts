import { readFileSync } from 'node:fs';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Installation } from '@/lib/db/repositories/installation.repository';
import type { WarrantyCardData } from '@/lib/pdf/warranty-card';

// ---------------------------------------------------------------- mocks for the route tests
const mocks = vi.hoisted(() => ({
  adminSession: vi.fn(),
  vendorSession: vi.fn(),
  findInstallation: vi.fn(),
  ip: { value: '203.0.113.1' },
}));

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));
vi.mock('@/lib/auth/session', () => ({ getSession: mocks.adminSession }));
vi.mock('@/lib/vendor/session', () => ({ getVendorSession: mocks.vendorSession }));
vi.mock('@/lib/db/repositories/installation.repository', () => ({
  installationRepository: {
    findById: mocks.findInstallation,
    // Same contract as the real query: the shop is part of the filter.
    findByIdForVendor: async (id: string, vendorId: string) => {
      const found = await mocks.findInstallation(id);
      return found?.vendorId === vendorId ? found : null;
    },
  },
}));
vi.mock('@/lib/security/request', () => ({
  getRequestMeta: async () => ({ ip: mocks.ip.value, origin: null, host: null }),
}));
vi.mock('@/lib/pdf/warranty-data', () => ({
  loadWarrantyCard: async () => cardData(),
  warrantyStatus: () => 'valid',
  cardFingerprint: () => 'f'.repeat(32),
}));

const { GET: adminGet } = await import('@/app/admin/(panel)/installations/[id]/pdf/route');
const { GET: vendorGet } = await import('@/app/vendor/(panel)/installations/[id]/pdf/route');
const { generateWarrantyCardPdf, hasUnprintableText } = await import('@/lib/pdf/warranty-card');
const { fitText, isPdfText, pdfText, toPdfText } = await import('@/lib/pdf/text');
const { PDF_RATE_RULE } = await import('@/lib/pdf/response');
const { featuresConfig } = await import('@/lib/config');
const { businessToday } = await import('@/lib/warranty/rules');

// ---------------------------------------------------------------- fixtures
const ID = 'a'.repeat(24);
const SHOP_A = 'b'.repeat(24);
const SHOP_B = 'c'.repeat(24);

const installation = { id: ID, vendorId: SHOP_A, warrantyNumber: 'PPF-2026-00042' } as Installation;

function cardData(overrides: Partial<WarrantyCardData> = {}): WarrantyCardData {
  return {
    warrantyNumber: 'PPF-2026-00042',
    status: 'valid',
    installedAt: new Date('2026-03-01'),
    warrantyExpiresAt: new Date('2036-03-01'),
    verifyUrl: 'https://www.example.ae/en/warranty/PPF-2026-00042',
    businessName: 'Phantom PPF',
    customer: { name: 'Sara Khan', email: 'sara@example.com', phone: '+971501234567' },
    vehicle: {
      make: 'Toyota',
      model: 'Land Cruiser',
      year: 2025,
      trim: 'GXR',
      vin: 'JTMHV05J804012345',
      plate: 'D 12345',
    },
    shop: {
      name: 'Shop A',
      installer: 'Ali',
      email: 'shop@example.com',
      phone: '+971500000000',
      address: 'Al Quoz, Dubai',
    },
    product: { name: 'Phantom Clear PPF', finish: 'Gloss' },
    lotNumber: 'LOT-1',
    hiddenTag: 'HT-77',
    coverage: 'Full front',
    film: { metresUsed: 6.5 },
    notes: 'Rear bumper excluded.',
    ...overrides,
  };
}

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const req = () => new Request('http://localhost/x');
let ipCounter = 0;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  mocks.ip.value = `203.0.113.${++ipCounter}`; // a fresh rate-limit bucket per test
  mocks.findInstallation.mockResolvedValue(installation);
  mocks.adminSession.mockResolvedValue({ userId: 'u1', role: 'owner' });
  mocks.vendorSession.mockResolvedValue({ userId: 'v1', vendorId: SHOP_A, mustChangePassword: false });
  // These tests cover the pro version, where vendor installations exist. Switched off: owner-sales.test.ts.
  featuresConfig.vendorPortal = true;
});

// ---------------------------------------------------------------- text helpers
describe('pdf text', () => {
  it('accepts English, accented letters and typographic marks, rejects other scripts and emoji', () => {
    expect(isPdfText('Sara Khan, Café “Gloss” – 10%')).toBe(true);
    expect(isPdfText('محمد')).toBe(false);
    expect(isPdfText('张伟')).toBe(false);
    expect(isPdfText('Sara 🚗')).toBe(false);
  });

  it('sanitises anything into printable text without throwing', () => {
    expect(toPdfText('محمد Khan')).toBe('???? Khan');
    expect(toPdfText('Line one\nline\ttwo  ')).toBe('Line one line two');
    expect(toPdfText(null)).toBe('');
    expect(toPdfText(6.5)).toBe('6.5');
  });

  it('draws every character it accepts with the built-in font', async () => {
    const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
    let all = '';
    for (let code = 0; code <= 0x2122; code++) {
      const char = String.fromCodePoint(code);
      if (isPdfText(char)) all += char;
    }
    expect(all.length).toBeGreaterThan(180);
    // The renderer always draws toPdfText(value): normalised, nothing accepted is replaced.
    const drawn = toPdfText(all);
    expect(drawn).toBe(all.normalize('NFC').replace(/\s+/g, ' ').trim());
    expect(() => font.encodeText(drawn)).not.toThrow();
  });

  it('shrinks, then wraps, then cuts text to fit', async () => {
    const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
    const opts = { size: 11, minSize: 8, maxWidth: 100, maxLines: 2 };

    expect(fitText(font, 'Short', opts)).toEqual({ lines: ['Short'], size: 11 });

    const long = fitText(font, 'word '.repeat(60).trim(), opts);
    expect(long.size).toBe(8);
    expect(long.lines).toHaveLength(2);
    expect(long.lines[1]!.endsWith('…')).toBe(true);
    long.lines.forEach((line) => expect(font.widthOfTextAtSize(line, 8)).toBeLessThanOrEqual(100));

    const oneWord = fitText(font, 'x'.repeat(200), opts);
    expect(font.widthOfTextAtSize(oneWord.lines[0]!, 8)).toBeLessThanOrEqual(100);
  });

  it('adds an English-only rule to form fields', async () => {
    const { z } = await import('zod');
    const schema = pdfText(z.string().trim().min(1));
    expect(schema.safeParse(' Sara ').data).toBe('Sara');
    expect(schema.safeParse('سارة').success).toBe(false);
  });
});

describe('forms that feed the warranty card', () => {
  it('reject non-English names on products, vendors and installations', async () => {
    const { productSchema } = await import('@/lib/config/schema');
    const { productsConfig } = await import('@/lib/config');
    const { vendorFormSchema } = await import('@/lib/admin/vendors');
    const { installationFormSchema } = await import('@/lib/vendor/installations');

    const product = productsConfig[0];
    expect(productSchema.safeParse(product).success).toBe(true);
    expect(productSchema.safeParse({ ...product, name: 'فيلم' }).success).toBe(false);
    expect(productSchema.safeParse({ ...product, finish: 'لامع' }).success).toBe(false);

    const vendor = {
      shopName: 'Shop A',
      contactName: 'Ali',
      email: 'a@example.com',
      phone: '+971501234567',
      address: 'Al Quoz, Dubai',
      installers: 'Ali\nOmar',
    };
    expect(vendorFormSchema.safeParse(vendor).success).toBe(true);
    expect(vendorFormSchema.safeParse({ ...vendor, shopName: 'محل' }).success).toBe(false);
    expect(vendorFormSchema.safeParse({ ...vendor, installers: 'Ali\nعمر' }).success).toBe(false);

    const install = {
      customerId: ID,
      vehicleId: 'v1',
      rollId: ID,
      installer: 'Ali',
      area: 'Full front',
      metresUsed: '6',
      installedAt: businessToday(),
    };
    expect(installationFormSchema.safeParse(install).success).toBe(true);
    expect(installationFormSchema.safeParse({ ...install, area: 'كامل' }).success).toBe(false);
  });
});

// ---------------------------------------------------------------- renderer
describe('warranty card renderer', () => {
  const samplePhoto = async () => {
    const sharp = (await import('sharp')).default;
    const { cardPhoto } = await import('@/lib/storage/vehicle-photo');
    const create = {
      width: 800,
      height: 600,
      channels: 3 as const,
      background: '#808080',
      noise: { type: 'gaussian' as const, mean: 128, sigma: 40 },
    };
    const jpeg = await sharp({ create }).jpeg().toBuffer();
    return cardPhoto(new Uint8Array(jpeg));
  };
  const logoBytes = new Uint8Array(readFileSync('public/brand/logo-phantom.png'));
  const pages = async (bytes: Uint8Array) => (await PDFDocument.load(bytes)).getPageCount();

  it('renders a one-page card with the logo', async () => {
    const bytes = await generateWarrantyCardPdf(cardData({ logoBytes }));
    expect(await pages(bytes)).toBe(1);
  });

  it('stays on one page with very long values', async () => {
    const long = 'Very long value '.repeat(40);
    const bytes = await generateWarrantyCardPdf(
      cardData({
        logoBytes,
        businessName: long,
        customer: { name: long, email: long, phone: long },
        vehicle: { make: long, model: long, year: 2025, trim: long, vin: long, plate: long },
        shop: { name: long, installer: long, email: long, phone: long, address: long },
        product: { name: long, finish: long },
        lotNumber: long,
        hiddenTag: long,
        coverage: long,
        notes: long,
        verifyUrl: `https://www.example.ae/${'x'.repeat(5000)}`, // too long for a QR code
      }),
      await samplePhoto(),
    );
    expect(await pages(bytes)).toBe(1);
  });

  it('prints the vehicle photo when given one, and survives a broken one', async () => {
    const without = await generateWarrantyCardPdf(cardData());
    const withPhoto = await generateWarrantyCardPdf(cardData(), await samplePhoto());
    expect(withPhoto.length).toBeGreaterThan(without.length + 5_000);
    expect(await pages(await generateWarrantyCardPdf(cardData(), new Uint8Array([1, 2, 3])))).toBe(1);
  });

  it('does not crash on Arabic, emoji or missing data, and reports the unprintable text', async () => {
    const data = cardData({
      customer: { name: 'محمد 🚗', email: '', phone: '' },
      vehicle: null,
      product: null,
      lotNumber: '',
      notes: '',
    });
    expect(hasUnprintableText(data)).toBe(true);
    expect(hasUnprintableText(cardData())).toBe(false);
    expect(hasUnprintableText(cardData({ notes: 'ملاحظة' }))).toBe(true);
    expect(await pages(await generateWarrantyCardPdf(data))).toBe(1);
  });

  it('reuses the logo across cards and survives a broken logo file', async () => {
    const first = await generateWarrantyCardPdf(cardData({ logoBytes }));
    const second = await generateWarrantyCardPdf(
      cardData({ logoBytes, customer: { name: 'Omar', email: '', phone: '' } }),
    );
    expect(second.length).toBeGreaterThan(50_000); // the logo is in every card
    expect(Math.abs(first.length - second.length)).toBeLessThan(1_000);
    const broken = await generateWarrantyCardPdf(cardData({ logoBytes: new Uint8Array([1, 2, 3]) }));
    expect(await pages(broken)).toBe(1);
  });

  it('renders voided and expired cards, and owner sales without a roll width', async () => {
    expect(await pages(await generateWarrantyCardPdf(cardData({ film: { metresUsed: 15, widthCm: 152.4 } })))).toBe(1);
    for (const status of ['voided', 'expired'] as const) {
      expect(await pages(await generateWarrantyCardPdf(cardData({ status })))).toBe(1);
    }
  });
});

// ---------------------------------------------------------------- routes
describe('admin warranty PDF route', () => {
  it('returns the PDF to an owner, never cached or indexed', async () => {
    const res = await adminGet(req(), ctx(ID));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('x-robots-tag')).toContain('noindex');
    expect(res.headers.get('content-disposition')).toBe('inline; filename="PPF-2026-00042.pdf"');
  });

  it('rejects a malformed id before any session or database work', async () => {
    const res = await adminGet(req(), ctx('../../etc'));
    expect(res.status).toBe(404);
    expect(mocks.adminSession).not.toHaveBeenCalled();
    expect(mocks.findInstallation).not.toHaveBeenCalled();
  });

  it('sends signed-out visitors to the login page', async () => {
    mocks.adminSession.mockResolvedValue(null);
    await expect(adminGet(req(), ctx(ID))).rejects.toThrow('redirect:/admin/login');
    expect(mocks.findInstallation).not.toHaveBeenCalled();
  });

  it('gives staff the card too, and answers unknown ids with 404', async () => {
    mocks.adminSession.mockResolvedValue({ userId: 'u2', role: 'staff' });
    expect((await adminGet(req(), ctx(ID))).status).toBe(200);

    mocks.findInstallation.mockResolvedValue(null);
    expect((await adminGet(req(), ctx(ID))).status).toBe(404);
  });

  it('hides a vendor installation while the vendor portal is switched off', async () => {
    featuresConfig.vendorPortal = false;
    expect((await adminGet(req(), ctx(ID))).status).toBe(404);
    mocks.findInstallation.mockResolvedValue({ ...installation, vendorId: undefined });
    expect((await adminGet(req(), ctx(ID))).status).toBe(200);
  });

  it('rate limits per IP before checking the session', async () => {
    for (let i = 0; i < PDF_RATE_RULE.requests; i++) await adminGet(req(), ctx(ID));
    mocks.adminSession.mockClear();
    const res = await adminGet(req(), ctx(ID));
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('60');
    expect(mocks.adminSession).not.toHaveBeenCalled();
  });
});

describe('vendor warranty PDF route', () => {
  it('returns the PDF for an installation of the vendor’s own shop', async () => {
    const res = await vendorGet(req(), ctx(ID));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
  });

  it('answers another shop’s installation exactly like a missing one', async () => {
    mocks.vendorSession.mockResolvedValue({ userId: 'v2', vendorId: SHOP_B, mustChangePassword: false });
    const other = await vendorGet(req(), ctx(ID));
    mocks.findInstallation.mockResolvedValue(null);
    const missing = await vendorGet(req(), ctx(ID));
    expect(other.status).toBe(404);
    expect(await other.text()).toBe(await missing.text());
  });

  it('sends signed-out vendors to login and temporary passwords to the account page', async () => {
    mocks.vendorSession.mockResolvedValue(null);
    await expect(vendorGet(req(), ctx(ID))).rejects.toThrow('redirect:/vendor/login');

    mocks.vendorSession.mockResolvedValue({ userId: 'v1', vendorId: SHOP_A, mustChangePassword: true });
    await expect(vendorGet(req(), ctx(ID))).rejects.toThrow('redirect:/vendor/account');
    expect(mocks.findInstallation).not.toHaveBeenCalled();
  });

  it('rejects a malformed id before any session or database work', async () => {
    expect((await vendorGet(req(), ctx('PPF-2026-00042'))).status).toBe(404);
    expect(mocks.vendorSession).not.toHaveBeenCalled();
  });

  it('does not exist while the vendor portal is switched off', async () => {
    featuresConfig.vendorPortal = false;
    expect((await vendorGet(req(), ctx(ID))).status).toBe(404);
    expect(mocks.vendorSession).not.toHaveBeenCalled();
  });
});
