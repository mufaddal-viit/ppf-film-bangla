import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Installation } from '@/lib/db/repositories/installation.repository';
import type { WarrantyCardData } from '@/lib/pdf/warranty-card';
import type * as WarrantyData from '@/lib/pdf/warranty-data';

// R2 is configured for this file only; env.ts reads process.env when it is first imported.
Object.assign(process.env, {
  R2_ACCOUNT_ID: '0123456789abcdef0123456789abcdef',
  R2_ACCESS_KEY_ID: 'test-key',
  R2_SECRET_ACCESS_KEY: 'test-secret',
  R2_BUCKET: 'ppf-files',
});

const R2 = 'https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com/ppf-files/';

// ---------------------------------------------------------------- an in-memory R2 behind fetch
const bucket = new Map<string, Uint8Array>();
const r2 = { failGet: false, failPut: false, requests: [] as { method: string; key: string; signed: boolean }[] };

vi.stubGlobal('fetch', async (input: Request | string, init?: RequestInit) => {
  const request = input instanceof Request ? input : new Request(input, init);
  const key = decodeURIComponent(request.url.slice(R2.length));
  r2.requests.push({
    method: request.method,
    key,
    signed: !!request.headers.get('authorization')?.startsWith('AWS4-HMAC-SHA256'),
  });
  if (!request.url.startsWith(R2)) return new Response('wrong host', { status: 400 });
  if (request.method === 'PUT') {
    if (r2.failPut) return new Response('', { status: 500 });
    bucket.set(key, new Uint8Array(await request.arrayBuffer()));
    return new Response('', { status: 200 });
  }
  if (request.method === 'GET') {
    if (r2.failGet) return new Response('', { status: 500 });
    const body = bucket.get(key);
    return body ? new Response(body as BodyInit, { status: 200 }) : new Response('', { status: 404 });
  }
  if (request.method === 'DELETE') {
    bucket.delete(key);
    return new Response(null, { status: 204 });
  }
  return new Response('', { status: 405 });
});

// ---------------------------------------------------------------- mocks for the card flow
const mocks = vi.hoisted(() => ({
  card: null as WarrantyCardData | null,
  setCardPdfKey: vi.fn(),
  findInstallation: vi.fn(),
  session: { userId: 'u1', role: 'owner' } as null | Record<string, unknown>,
}));

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));
vi.mock('@/lib/auth/session', () => ({ getSession: async () => mocks.session }));
vi.mock('@/lib/security/request', () => ({
  getRequestMeta: async () => ({ ip: '203.0.113.9', origin: null, host: null }),
}));

vi.mock('@/lib/pdf/warranty-data', async (importOriginal) => ({
  ...(await importOriginal<typeof WarrantyData>()),
  loadWarrantyCard: async () => mocks.card,
}));
vi.mock('@/lib/db/repositories/installation.repository', () => ({
  installationRepository: { setCardPdfKey: mocks.setCardPdfKey, findById: mocks.findInstallation },
}));

const { storage, StorageError, isStorageConfigured } = await import('@/lib/storage/r2');
const { processVehiclePhoto, cardPhoto, PhotoError, MAX_PHOTO_BYTES, photoUploadAllowed, PHOTO_UPLOAD_RULE, thumbKey } =
  await import('@/lib/storage/vehicle-photo');
const { GET: photoGet } = await import('@/app/admin/(panel)/installations/[id]/photo/route');
const { warrantyPdfResponse } = await import('@/lib/pdf/response');
const { cardFingerprint } = await import('@/lib/pdf/warranty-data');

// ---------------------------------------------------------------- fixtures
const ID = 'a'.repeat(24);
const by = { portal: 'admin' as const, userId: 'u1' };

function card(overrides: Partial<WarrantyCardData> = {}): WarrantyCardData {
  return {
    warrantyNumber: 'PPF-2026-00042',
    status: 'valid',
    installedAt: new Date('2026-03-01'),
    warrantyExpiresAt: new Date('2036-03-01'),
    verifyUrl: 'https://www.example.ae/en/warranty/PPF-2026-00042',
    businessName: 'Phantom PPF',
    customer: { name: 'Sara Khan', email: 'sara@example.com', phone: '+971501234567' },
    vehicle: { make: 'Toyota', model: 'Land Cruiser' },
    shop: {
      name: 'Phantom PPF',
      installer: 'Ali',
      email: 'info@example.com',
      phone: '+971500000000',
      address: 'Dubai',
    },
    product: { name: 'Fossil PPF', finish: 'Gloss' },
    lotNumber: '',
    hiddenTag: '',
    coverage: 'Full front',
    film: { metresUsed: 6.5 },
    notes: '',
    ...overrides,
  };
}

const installation = (overrides: Partial<Installation> = {}) =>
  ({ id: ID, warrantyNumber: 'PPF-2026-00042', ...overrides }) as Installation;

const cardKey = (data: WarrantyCardData) => `warranty-cards/${ID}/${cardFingerprint(data)}.pdf`;
const methods = () => r2.requests.map((r) => `${r.method} ${r.key}`);

async function photoFile(width = 3000, height = 2000, format: 'png' | 'jpeg' | 'gif' = 'png'): Promise<File> {
  const image = sharp({ create: { width, height, channels: 3, background: '#3366aa' } });
  const bytes = await image
    .withExif({ IFD0: { Copyright: 'secret-camera-owner' } })
    [format]()
    .toBuffer();
  return new File([new Uint8Array(bytes)], `car.${format}`, { type: `image/${format}` });
}

beforeEach(() => {
  bucket.clear();
  r2.requests = [];
  r2.failGet = false;
  r2.failPut = false;
  mocks.card = card();
  mocks.setCardPdfKey.mockReset();
  mocks.findInstallation.mockReset();
  mocks.session = { userId: 'u1', role: 'owner' };
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

// ---------------------------------------------------------------- storage client
describe('R2 storage client', () => {
  it('signs every request and talks to the configured bucket only', async () => {
    expect(isStorageConfigured()).toBe(true);
    await storage.put('warranty-cards/x/y.pdf', new Uint8Array([1, 2, 3]), 'application/pdf');
    expect(await storage.get('warranty-cards/x/y.pdf')).toEqual(new Uint8Array([1, 2, 3]));
    expect(await storage.get('warranty-cards/x/missing.pdf')).toBeNull();
    await storage.delete('warranty-cards/x/y.pdf');
    expect(bucket.size).toBe(0);
    expect(r2.requests.every((r) => r.signed)).toBe(true);
  });

  it('refuses keys it did not build, without sending anything', async () => {
    for (const key of ['../secret.pdf', 'a/../../b.pdf', 'photo.exe', '/abs.pdf', 'a b.pdf']) {
      await expect(storage.get(key)).rejects.toThrow(StorageError);
    }
    expect(r2.requests).toHaveLength(0);
  });

  it('turns R2 errors into StorageError', async () => {
    r2.failPut = true;
    await expect(storage.put('vehicle-photos/a.jpg', new Uint8Array([1]), 'image/jpeg')).rejects.toThrow(StorageError);
  });
});

describe('R2 environment variables', () => {
  it('are all or none', async () => {
    const { parseEnv } = await import('@/lib/env.schema');
    const base = { MONGODB_URI: 'mongodb://localhost/x' };
    expect(() => parseEnv(base)).not.toThrow();
    expect(() => parseEnv({ ...base, R2_BUCKET: 'ppf-files' })).toThrow(/R2_ACCOUNT_ID/);
    expect(() =>
      parseEnv({
        ...base,
        R2_ACCOUNT_ID: 'not-an-id',
        R2_ACCESS_KEY_ID: 'k',
        R2_SECRET_ACCESS_KEY: 's',
        R2_BUCKET: 'b-1',
      }),
    ).toThrow();
  });
});

// ---------------------------------------------------------------- vehicle photo
describe('vehicle photo processing', () => {
  it('re-encodes to a JPEG of at most 1600 px and drops all metadata, with a 320 px thumbnail', async () => {
    const { photo, thumb } = await processVehiclePhoto(await photoFile());
    const meta = await sharp(photo).metadata();
    expect(meta.format).toBe('jpeg');
    expect(Math.max(meta.width!, meta.height!)).toBe(1600);
    expect(meta.exif).toBeUndefined();
    expect(Buffer.from(photo).includes('secret-camera-owner')).toBe(false);
    const small = await sharp(thumb).metadata();
    expect([small.format, Math.max(small.width!, small.height!), small.exif]).toEqual(['jpeg', 320, undefined]);
    expect(thumbKey('vehicle-photos/abc.jpg')).toBe('vehicle-photos/abc-thumb.jpg');
  });

  it('limits uploads per user', async () => {
    for (let i = 0; i < PHOTO_UPLOAD_RULE.requests; i++) expect(await photoUploadAllowed('busy-user')).toBe(true);
    expect(await photoUploadAllowed('busy-user')).toBe(false);
    expect(await photoUploadAllowed('other-user')).toBe(true);
  });

  it('keeps small photos at their size', async () => {
    const meta = await sharp((await processVehiclePhoto(await photoFile(800, 600, 'jpeg'))).photo).metadata();
    expect([meta.width, meta.height]).toEqual([800, 600]);
  });

  it('refuses other formats, non-images and oversized files', async () => {
    await expect(processVehiclePhoto(await photoFile(100, 100, 'gif'))).rejects.toThrow(PhotoError);
    await expect(processVehiclePhoto(new File(['<script>alert(1)</script>'], 'car.jpg'))).rejects.toThrow(PhotoError);
    await expect(processVehiclePhoto(new File([new Uint8Array(MAX_PHOTO_BYTES + 1)], 'big.jpg'))).rejects.toThrow(
      'too large',
    );
  });

  it('crops the card version to the 16:10 frame', async () => {
    const { photo } = await processVehiclePhoto(await photoFile(900, 1600));
    const meta = await sharp(await cardPhoto(photo)).metadata();
    expect([meta.width, meta.height, meta.format]).toEqual([760, 475, 'jpeg']);
  });
});

// ---------------------------------------------------------------- stored warranty cards
describe('warranty cards stored in R2', () => {
  it('generates and stores the card on the first download, then serves the stored file', async () => {
    const first = await warrantyPdfResponse(installation(), by);
    expect(first.status).toBe(200);
    const key = cardKey(mocks.card!);
    expect(bucket.has(key)).toBe(true);
    expect(mocks.setCardPdfKey).toHaveBeenCalledWith(ID, key);

    // Prove the second download comes from R2: the stored file is not what the renderer would draw.
    bucket.set(key, new TextEncoder().encode('%PDF-stored'));
    r2.requests = [];
    const second = await warrantyPdfResponse(installation({ cardPdfKey: key }), by);
    expect(await second.text()).toBe('%PDF-stored');
    expect(second.headers.get('cache-control')).toBe('private, no-store');
    expect(methods()).toEqual([`GET ${key}`]);
  });

  it('makes a new card when anything printed on it changes, and deletes the old one', async () => {
    const oldKey = cardKey(mocks.card!);
    bucket.set(oldKey, new TextEncoder().encode('%PDF-old'));
    mocks.card = card({ customer: { name: 'Sara Khan', email: 'new@example.com', phone: '+971501234567' } });
    const newKey = cardKey(mocks.card);
    expect(newKey).not.toBe(oldKey);

    const res = await warrantyPdfResponse(installation({ cardPdfKey: oldKey }), by);
    expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(1000);
    expect(bucket.has(newKey)).toBe(true);
    expect(bucket.has(oldKey)).toBe(false);
    expect(mocks.setCardPdfKey).toHaveBeenCalledWith(ID, newKey);
  });

  it('changes the fingerprint for a voided or expired warranty and for a new photo', () => {
    const base = cardFingerprint(card());
    expect(cardFingerprint(card({ status: 'voided' }))).not.toBe(base);
    expect(cardFingerprint(card({ status: 'expired' }))).not.toBe(base);
    expect(cardFingerprint(card({ vehiclePhotoKey: 'vehicle-photos/b.jpg' }))).not.toBe(base);
    expect(cardFingerprint(card({ logoBytes: new Uint8Array([1]) }))).not.toBe(base);
    expect(cardFingerprint(card())).toBe(base);
  });

  it('still answers with a card when R2 fails', async () => {
    r2.failGet = true;
    r2.failPut = true;
    const key = cardKey(mocks.card!);
    const res = await warrantyPdfResponse(installation({ cardPdfKey: key }), by);
    expect(res.status).toBe(200);
    expect((await PDFDocument.load(new Uint8Array(await res.arrayBuffer()))).getPageCount()).toBe(1);
    expect(mocks.setCardPdfKey).not.toHaveBeenCalled();
  });

  it('prints the stored vehicle photo, and does not keep a card whose photo could not be read', async () => {
    const photoKey = 'vehicle-photos/0b0e7c1e-0000-4000-8000-000000000000.jpg';
    mocks.card = card({ vehiclePhotoKey: photoKey });

    const missing = await warrantyPdfResponse(installation(), by);
    expect(missing.status).toBe(200);
    expect(bucket.has(cardKey(mocks.card))).toBe(false);

    bucket.set(photoKey, (await processVehiclePhoto(await photoFile(1200, 800, 'jpeg'))).photo);
    const withPhoto = await warrantyPdfResponse(installation(), by);
    expect(withPhoto.status).toBe(200);
    expect(bucket.has(cardKey(mocks.card))).toBe(true);
  });
});

// ---------------------------------------------------------------- photo route
describe('admin photo route', () => {
  const photoKey = 'vehicle-photos/0b0e7c1e-0000-4000-8000-000000000001.jpg';
  const get = (query = '') =>
    photoGet(new Request(`http://localhost/admin/installations/${ID}/photo${query}`), {
      params: Promise.resolve({ id: ID }),
    });

  it('serves the photo or its thumbnail, privately', async () => {
    mocks.findInstallation.mockResolvedValue(installation({ vehiclePhotoKey: photoKey }));
    bucket.set(photoKey, new TextEncoder().encode('full'));
    bucket.set(thumbKey(photoKey), new TextEncoder().encode('thumb'));
    const full = await get();
    expect([full.status, full.headers.get('content-type'), await full.text()]).toEqual([200, 'image/jpeg', 'full']);
    expect(full.headers.get('cache-control')).toBe('private, no-store');
    expect(await (await get('?size=thumb')).text()).toBe('thumb');
  });

  it('falls back to the full photo when there is no thumbnail', async () => {
    mocks.findInstallation.mockResolvedValue(installation({ vehiclePhotoKey: photoKey }));
    bucket.set(photoKey, new TextEncoder().encode('full'));
    expect(await (await get('?size=thumb')).text()).toBe('full');
  });

  it('answers 404 without a photo, and sends signed-out visitors to login', async () => {
    mocks.findInstallation.mockResolvedValue(installation());
    expect((await get()).status).toBe(404);
    mocks.session = null;
    await expect(get()).rejects.toThrow('redirect:/admin/login');
  });
});
