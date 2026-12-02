/**
 * The normal version, against a real (in-memory) MongoDB: the owner records a sale straight to a
 * car owner and issues the warranty, with the vendor portal switched off. Also covers the security
 * fixes that came with it (A to G in plan.md).
 */
import type { MongoMemoryServer } from 'mongodb-memory-server';
import type * as ConfigModule from '@/lib/config';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  admin: null as null | Record<string, unknown>,
  vendor: null as null | Record<string, unknown>,
}));

vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
// Two test products next to the real ones, so the tests do not depend on config/products.ts.
vi.mock('@/lib/config', async (importOriginal) => {
  const actual = await importOriginal<typeof ConfigModule>();
  const base = actual.productsConfig[0];
  return {
    ...actual,
    productsConfig: [
      ...actual.productsConfig,
      { ...base, id: 'test-film', name: 'Test Film', finish: 'Gloss', warrantyYears: 10, onSale: true },
      { ...base, id: 'old-film', name: 'Old Film', finish: 'Matte', warrantyYears: 5, onSale: false },
    ],
  };
});
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('notFound');
  },
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && /^(notFound|redirect)/.test(error.message)) throw error;
  },
}));
vi.mock('@/lib/auth/session', () => ({
  requireSession: async () => mocks.admin,
  getSession: async () => mocks.admin,
}));
vi.mock('@/lib/vendor/session', () => ({
  requireVendorSession: async () => mocks.vendor,
  getVendorSession: async () => mocks.vendor,
}));
vi.mock('@/lib/security/request', () => ({
  getRequestMeta: async () => ({ ip: `203.0.113.${Math.floor(Math.random() * 250)}`, origin: null, host: null }),
  isAllowedOrigin: () => true,
}));

let mongod: MongoMemoryServer;
let m: Awaited<ReturnType<typeof loadModules>>;

async function loadModules() {
  // First on its own: modules imported in parallel below could otherwise see the unmocked config.
  await import('@/lib/config');
  const [client, collections, customers, installations, vendors, config, rules] = await Promise.all([
    import('@/lib/db/client'),
    import('@/lib/db/collections'),
    import('@/lib/db/repositories/customer.repository'),
    import('@/lib/db/repositories/installation.repository'),
    import('@/lib/db/repositories/vendor.repository'),
    import('@/lib/config'),
    import('@/lib/warranty/rules'),
  ]);
  const [adminSales, adminCustomers, vendorCustomers, warrantyData] = await Promise.all([
    import('@/lib/admin/installations'),
    import('@/lib/admin/customers'),
    import('@/lib/vendor/customers'),
    import('@/lib/pdf/warranty-data'),
  ]);
  return {
    ...client,
    ...collections,
    customers: customers.customerRepository,
    installations: installations.installationRepository,
    vendors: vendors.vendorRepository,
    featuresConfig: config.featuresConfig,
    rules,
    ...adminSales,
    ...adminCustomers,
    ...vendorCustomers,
    ...warrantyData,
  };
}

beforeAll(async () => {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri();
  process.env.MONGODB_DB = 'owner-sales-test';
  m = await loadModules();
}, 120_000);

afterAll(async () => {
  await m?.closeDb();
  await mongod?.stop();
});

// ---------------------------------------------------------------- fixtures
const OWNER = { userId: 'owner-1', email: 'owner@example.com', name: 'Owner', role: 'owner' };
const STAFF = { userId: 'staff-1', email: 'staff@example.com', name: 'Staff', role: 'staff' };

const productId = 'test-film';
const retiredProductId = 'old-film';
let own: { id: string; vehicleId: string };
let shopClient: { id: string; vehicleId: string; vendorId: string };

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

async function customerWithCar(name: string, phone: string, vendorId?: string) {
  const { id } = await m.customers.create({
    name,
    phone,
    tags: [],
    marketingOptIn: false,
    vehicles: [{ make: 'Toyota', model: 'Land Cruiser', plate: 'D 12345' }],
    ...(vendorId && { vendorId }),
  });
  return { id, vehicleId: (await m.customers.findById(id))!.vehicles[0]!.id };
}

const saleForm = (customer: { id: string; vehicleId: string }, extra: Record<string, string> = {}) =>
  form({
    customerId: customer.id,
    vehicleId: customer.vehicleId,
    productId,
    installer: 'Omar',
    area: 'Full front',
    metresUsed: '6.5',
    lotNumber: 'LOT 2026-77',
    installedAt: m.rules.businessToday(),
    ...extra,
  });

/** Runs an action that ends in redirect() and returns the id at the end of the URL. */
async function redirectedId(promise: Promise<unknown>): Promise<string> {
  const error = await promise.then(
    (result) => {
      throw new Error(`expected a redirect, got ${JSON.stringify(result)}`);
    },
    (e: Error) => e,
  );
  const match = /^redirect:.*\/([0-9a-f]{24})(\?.*)?$/.exec(error.message);
  if (!match) throw error;
  return match[1]!;
}

async function recordOwnSale(extra: Record<string, string> = {}) {
  mocks.admin = OWNER;
  return redirectedId(m.recordSale(null, saleForm(own, extra)));
}

beforeEach(async () => {
  const db = await m.getDb();
  await db.dropDatabase();
  await m.ensureSchema(db);
  m.featuresConfig.vendorPortal = false;
  mocks.admin = OWNER;
  mocks.vendor = null;
  const { id: vendorId } = await m.vendors.create({
    shopName: 'Shop A',
    contactName: 'Ali',
    email: 'shop@example.com',
    phone: '+971500000000',
    address: 'Al Quoz, Dubai',
    installers: ['Ali'],
  });
  own = await customerWithCar('Sara Khan', '+971501234567');
  shopClient = { ...(await customerWithCar('Shop client', '+971509999999', vendorId)), vendorId };
});

// ---------------------------------------------------------------- owner sales
describe('recording a sale (owner to car owner)', () => {
  it('issues a warranty with no shop and no roll, expiring after the product’s warranty years', async () => {
    const id = await recordOwnSale();
    const sale = (await m.installations.findById(id))!;
    expect(sale.warrantyNumber).toMatch(/^PPF-\d{4}-\d{5}$/);
    expect(sale.vendorId).toBeUndefined();
    expect(sale.rollId).toBeUndefined();
    expect(sale.lotNumber).toBe('LOT 2026-77');
    expect(sale.warrantyExpiresAt.getUTCFullYear()).toBe(sale.installedAt.getUTCFullYear() + 10);
    expect(await m.installations.list({}, { skip: 0, limit: 10 })).toMatchObject({ total: 1 });
  });

  it('keeps the product as sold, so later changes to config/products.ts do not alter the card', async () => {
    const sale = (await m.installations.findById(await recordOwnSale()))!;
    expect(sale).toMatchObject({ productId: 'test-film', productName: 'Test Film', productFinish: 'Gloss' });
    const renamed = { ...sale, productName: 'Name at the time of sale', productFinish: 'Satin' };
    expect((await m.loadWarrantyCard(renamed)).product).toEqual({ name: 'Name at the time of sale', finish: 'Satin' });
    // A record without the stored name falls back to the product in config, then to nothing.
    const bare = { ...sale };
    delete bare.productName;
    delete bare.productFinish;
    expect((await m.loadWarrantyCard(bare)).product).toEqual({ name: 'Test Film', finish: 'Gloss' });
    expect((await m.loadWarrantyCard({ ...bare, productId: 'gone' })).product).toBeNull();
  });

  it('refuses a product id that is not in config/products.ts', async () => {
    expect(await m.recordSale(null, saleForm(own, { productId: 'no-such-film' }))).toEqual({
      ok: false,
      message: 'That product no longer exists.',
    });
  });

  it('prints the business as the installation shop and the typed LOT number on the card', async () => {
    const sale = (await m.installations.findById(await recordOwnSale()))!;
    const card = await m.loadWarrantyCard(sale);
    const { siteConfig } = await import('@/lib/config');
    expect(card.shop).toMatchObject({ name: siteConfig.business.name, email: siteConfig.contact.email });
    expect(card.lotNumber).toBe('LOT 2026-77');
    expect(card.customer.name).toBe('Sara Khan');
    expect(card.film).toEqual({ metresUsed: sale.metresUsed, widthCm: undefined });
  });

  it('is open to staff as well as the owner', async () => {
    mocks.admin = STAFF;
    await expect(redirectedId(m.recordSale(null, saleForm(own)))).resolves.toMatch(/^[0-9a-f]{24}$/);
  });

  it('never sells to a shop’s client, even with the vendor portal on', async () => {
    m.featuresConfig.vendorPortal = true;
    const result = await m.recordSale(null, saleForm(shopClient));
    expect(result).toEqual({ ok: false, message: 'That customer no longer exists.' });
    expect((await m.installations.list({}, { skip: 0, limit: 10 })).total).toBe(0);
  });

  it('refuses a retired product, a vehicle of someone else, and Arabic text for the card', async () => {
    expect(await m.recordSale(null, saleForm(own, { productId: retiredProductId }))).toMatchObject({ ok: false });
    expect(await m.recordSale(null, saleForm(own, { vehicleId: shopClient.vehicleId }))).toEqual({
      ok: false,
      message: 'That vehicle is no longer on this customer.',
    });
    expect(await m.recordSale(null, saleForm(own, { installer: 'عمر' }))).toMatchObject({
      fieldErrors: { installer: expect.any(String) },
    });
  });

  it('only takes installation dates from today back to 365 days', async () => {
    const day = (offset: number) => {
      const date = new Date(`${m.rules.businessToday()}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + offset);
      return date.toISOString().slice(0, 10);
    };
    for (const installedAt of [day(1), day(-366), '2026-02-30', '01/03/2026', '']) {
      expect(await m.recordSale(null, saleForm(own, { installedAt })), installedAt).toMatchObject({
        fieldErrors: { installedAt: expect.any(String) },
      });
    }
    await expect(recordOwnSale({ installedAt: day(-365) })).resolves.toBeTruthy();
  });

  it('voids a sale without touching any roll', async () => {
    const id = await recordOwnSale();
    const result = await m.voidInstallation(null, form({ id, reason: 'Entered twice' }));
    expect(result).toEqual({ ok: true, message: expect.stringMatching(/voided\.$/) });
    expect((await m.installations.findById(id))!.voidedAt).toBeInstanceOf(Date);
  });
});

// ---------------------------------------------------------------- E: date rules
describe('warranty card details', () => {
  it('records the hidden tag and notes, and the card prints them with the trim, VIN and emails', async () => {
    await m.customers.updateDetails(
      { name: 'Sara Khan', phone: '+971501234567', email: 'sara@example.com', tags: [], marketingOptIn: false },
      own.id,
    );
    expect(
      await m.addCustomerVehicle(
        null,
        form({
          id: own.id,
          make: 'Nissan',
          model: 'Patrol',
          year: '',
          plate: '',
          trim: 'LE',
          vin: 'jn1-tanz62u0123456',
        }),
      ),
    ).toMatchObject({ ok: true });
    const vehicle = (await m.customers.findById(own.id))!.vehicles.find((v) => v.make === 'Nissan')!;
    expect(vehicle).toMatchObject({ trim: 'LE', vin: 'JN1TANZ62U0123456' });

    const id = await recordOwnSale({
      vehicleId: vehicle.id,
      hiddenTag: 'HT 633249747',
      notes: 'Rear bumper excluded.',
    });
    const sale = (await m.installations.findById(id))!;
    expect(sale).toMatchObject({ hiddenTag: 'HT 633249747', notes: 'Rear bumper excluded.' });
    expect(sale.vehiclePhotoKey).toBeUndefined();

    const card = await m.loadWarrantyCard(sale);
    expect(card).toMatchObject({ hiddenTag: 'HT 633249747', notes: 'Rear bumper excluded.' });
    expect(card.customer.email).toBe('sara@example.com');
    expect(card.vehicle).toMatchObject({ trim: 'LE', vin: 'JN1TANZ62U0123456' });
  });

  it('refuses a mistyped VIN and notes the card cannot print', async () => {
    const vin = await m.addCustomerVehicle(
      null,
      form({ id: own.id, make: 'Nissan', model: 'Patrol', year: '', plate: '', trim: '', vin: 'JN1TANZ62UO123456' }),
    );
    expect(vin).toMatchObject({ ok: false, fieldErrors: { vin: 'Enter the 17-character VIN.' } });
    expect(await m.recordSale(null, saleForm(own, { notes: 'ملاحظة' }))).toMatchObject({ ok: false });
    expect(await m.recordSale(null, saleForm(own, { notes: 'x'.repeat(301) }))).toMatchObject({ ok: false });
  });

  it('treats an empty file input as no photo, and refuses a photo while storage is not set up', async () => {
    const empty = saleForm(own);
    empty.set('photo', new File([], ''));
    await expect(redirectedId(m.recordSale(null, empty))).resolves.toMatch(/^[0-9a-f]{24}$/);

    const withPhoto = saleForm(own);
    withPhoto.set('photo', new File([new Uint8Array([0xff, 0xd8, 0xff])], 'car.jpg', { type: 'image/jpeg' }));
    expect(await m.recordSale(null, withPhoto)).toEqual({
      ok: false,
      message: 'Photo storage is not set up, so photos cannot be added yet.',
    });
    expect((await m.installations.list({}, { skip: 0, limit: 10 })).total).toBe(1);
  });

  it('swaps the photo key and returns the old one, but never on a voided installation', async () => {
    const id = await recordOwnSale();
    expect(await m.installations.setVehiclePhoto(id, 'vehicle-photos/a.jpg')).toBe('');
    expect(await m.installations.setVehiclePhoto(id, 'vehicle-photos/b.jpg')).toBe('vehicle-photos/a.jpg');
    expect((await m.installations.findById(id))!.vehiclePhotoKey).toBe('vehicle-photos/b.jpg');
    expect(await m.installations.setVehiclePhoto(id)).toBe('vehicle-photos/b.jpg');
    expect((await m.installations.findById(id))!.vehiclePhotoKey).toBeUndefined();

    await m.installations.void(id, 'test');
    expect(await m.installations.setVehiclePhoto(id, 'vehicle-photos/c.jpg')).toBeNull();
    expect(await m.removeInstallationPhoto(null, form({ id }))).toEqual({
      ok: false,
      message: 'This installation is voided.',
    });
  });
});

describe('fewer steps: customer, car and sale', () => {
  const newCustomer = (extra: Record<string, string> = {}) =>
    form({ name: 'Omar Khalid', phone: '+971507777777', email: '', tags: '', ...extra });
  const car = { make: 'Nissan', model: 'Patrol', year: '2025', plate: 'A 1', trim: 'LE', vin: 'jn1tanz62u0123456' };
  const sale = () => ({
    productId,
    installer: 'Omar',
    area: 'Full front',
    metresUsed: '6',
    lotNumber: '',
    installedAt: m.rules.businessToday(),
  });

  it('adds a customer with or without a car, and offers the sale next', async () => {
    const plain = await m.createCustomer(null, newCustomer()).catch((e: Error) => e);
    expect((plain as Error).message).toMatch(/^redirect:\/admin\/customers\/[0-9a-f]{24}\?added=1$/);
    expect((await m.customers.findOwnByPhone('+971507777777'))!.vehicles).toEqual([]);

    await redirectedId(m.createCustomer(null, newCustomer({ phone: '+971508888888', ...car })));
    const withCar = (await m.customers.findOwnByPhone('+971508888888'))!;
    expect(withCar.vehicles).toHaveLength(1);
    expect(withCar.vehicles[0]).toMatchObject({
      make: 'Nissan',
      model: 'Patrol',
      year: 2025,
      vin: 'JN1TANZ62U0123456',
    });
  });

  it('asks for make and model once any car field is filled in', async () => {
    const result = await m.createCustomer(null, newCustomer({ phone: '+971509999999', year: '2024' }));
    expect(result).toMatchObject({ ok: false, fieldErrors: { make: expect.any(String), model: expect.any(String) } });
    expect(await m.customers.findOwnByPhone('+971509999999')).toBeNull();
  });

  it('adds a new car with the sale on "Record a sale"', async () => {
    const id = await recordOwnSale({ vehicleId: m.NEW_VEHICLE, ...car });
    const sale = (await m.installations.findById(id))!;
    const customer = (await m.customers.findById(own.id))!;
    expect(customer.vehicles).toHaveLength(2);
    const added = customer.vehicles.find((v) => v.id === sale.vehicleId)!;
    expect(added).toMatchObject({ make: 'Nissan', model: 'Patrol', trim: 'LE' });

    const missing = await m.recordSale(null, saleForm(own, { vehicleId: m.NEW_VEHICLE }));
    expect(missing).toMatchObject({ ok: false, fieldErrors: { make: expect.any(String) } });
    expect((await m.customers.findById(own.id))!.vehicles).toHaveLength(2);
  });

  it('records a new customer, their car and the sale in one step', async () => {
    const id = await redirectedId(m.recordSaleForNewCustomer(null, newCustomer({ ...car, ...sale() })));
    const installation = (await m.installations.findById(id))!;
    const customer = (await m.customers.findOwnByPhone('+971507777777'))!;
    expect(installation.customerId).toBe(customer.id);
    expect(installation.vehicleId).toBe(customer.vehicles[0]!.id);
    expect(customer.vehicles[0]).toMatchObject({ make: 'Nissan', vin: 'JN1TANZ62U0123456' });
  });

  it('creates nothing when the phone number is already a customer, and says who has it', async () => {
    const before = (await m.installations.list({}, { skip: 0, limit: 10 })).total;
    const result = await m.recordSaleForNewCustomer(
      null,
      newCustomer({ name: 'Someone Else', phone: '+971501234567', ...car, ...sale() }),
    );
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining('Sara Khan already has') });
    expect((await m.installations.list({}, { skip: 0, limit: 10 })).total).toBe(before);
    expect((await m.customers.findById(own.id))!.vehicles).toHaveLength(1);
  });

  it('creates nothing when part of the form is wrong', async () => {
    const result = await m.recordSaleForNewCustomer(null, newCustomer({ make: 'Nissan', ...sale() }));
    expect(result).toMatchObject({ ok: false, fieldErrors: { model: expect.any(String) } });
    expect(await m.customers.findOwnByPhone('+971507777777')).toBeNull();
  });
});

describe('installations list filters', () => {
  const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
  const inDays = (days: number) => new Date(Date.now() + days * 86_400_000);
  const sale = (extra: Partial<Parameters<typeof m.installations.create>[0]>) =>
    m.installations.create({
      customerId: own.id,
      vehicleId: own.vehicleId,
      productId,
      productName: 'Test Film',
      productFinish: 'Gloss',
      installer: 'Omar',
      area: 'Full front',
      metresUsed: 6,
      installedAt: day('2026-03-10'),
      warrantyExpiresAt: inDays(3000),
      ...extra,
    } as Parameters<typeof m.installations.create>[0]);
  const numbers = async (filter: Parameters<typeof m.installations.list>[0]) =>
    (await m.installations.list(filter, { skip: 0, limit: 50 })).items.map((i) => i.warrantyNumber).sort();

  it('filters by product, status, installation dates and customer', async () => {
    const a = await sale({});
    const b = await sale({ productId: retiredProductId, installedAt: day('2026-01-05') });
    const c = await sale({ warrantyExpiresAt: inDays(10), installedAt: day('2026-03-31') });
    const d = await sale({ warrantyExpiresAt: inDays(-1) });
    const e = await sale({});
    await m.installations.void(e.id, 'Entered twice');
    const other = await customerWithCar('Bilal Ahmed', '+971502222222');
    const f = await sale({ customerId: other.id, vehicleId: other.vehicleId, area: 'Bonnet' });

    expect(await numbers({ productId: retiredProductId })).toEqual([b.warrantyNumber]);
    expect(await numbers({ status: 'voided' })).toEqual([e.warrantyNumber]);
    expect(await numbers({ status: 'expired' })).toEqual([d.warrantyNumber]);
    expect(await numbers({ status: 'expiring' })).toEqual([c.warrantyNumber]);
    expect(await numbers({ status: 'active' })).toEqual(
      [a.warrantyNumber, b.warrantyNumber, c.warrantyNumber, f.warrantyNumber].sort(),
    );
    // `to` includes the whole of its day.
    expect(await numbers({ from: '2026-03-31', to: '2026-03-31' })).toEqual([c.warrantyNumber]);
    expect(await numbers({ to: '2026-01-31' })).toEqual([b.warrantyNumber]);

    // The search finds a sale by its customer's name, phone or plate.
    const bilal = await m.customers.idsMatching('bilal');
    expect(await numbers({ q: 'bilal', customerIds: bilal })).toEqual([f.warrantyNumber]);
    expect(await numbers({ q: f.warrantyNumber })).toEqual([f.warrantyNumber]);
  });

  it('reads filters from the URL and drops anything malformed', async () => {
    const { parseInstallationFilters, filtersToSearch } = await import('@/lib/admin/installation-filters');
    expect(
      parseInstallationFilters({
        q: '  PPF ',
        product: 'nope',
        status: 'deleted',
        from: '2026-02-30',
        to: '2026-04-01',
        vendor: 'not-an-id',
      }),
    ).toEqual({ q: 'PPF', to: '2026-04-01' });
    const swapped = parseInstallationFilters({ from: '2026-05-01', to: '2026-04-01', status: 'expired' });
    expect(swapped).toEqual({ from: '2026-04-01', to: '2026-05-01', status: 'expired' });
    expect(filtersToSearch(swapped, 2)).toBe('status=expired&from=2026-04-01&to=2026-05-01&page=2');
    expect(parseInstallationFilters({ product: productId })).toEqual({ productId });
    const vendorId = '65a1b2c3d4e5f60718293a4b';
    expect(parseInstallationFilters({ vendor: vendorId }, { allowVendor: true })).toEqual({ vendorId });
  });
});

describe('installation date rules', () => {
  const at = (iso: string) => () => new Date(iso);

  it('uses the business’s calendar day, not the server’s', () => {
    // 03:00 UTC on 1 March is still 28 February in America/Chicago (config/site.ts).
    expect(m.rules.businessToday(new Date('2027-03-01T03:00:00Z'), 'America/Chicago')).toBe('2027-02-28');
    expect(m.rules.businessToday(new Date('2027-03-01T03:00:00Z'), 'Asia/Dubai')).toBe('2027-03-01');
  });

  it('accepts the allowed range and nothing outside it', () => {
    const today = m.rules.businessToday(new Date('2027-06-15T12:00:00Z'));
    const schema = m.rules.installedAtSchema(30, at('2027-06-15T12:00:00Z'));
    expect(schema.parse(today)).toEqual(new Date(`${today}T00:00:00Z`));
    expect(schema.safeParse('2027-05-16').success).toBe(true);
    expect(schema.safeParse('2027-05-15').success).toBe(false);
    expect(schema.safeParse('2027-06-16').success).toBe(false);
    expect(schema.safeParse('2100-01-01').success).toBe(false);
  });

  it('ends a warranty started on 29 February on 28 February', () => {
    expect(m.rules.warrantyExpiry(new Date('2028-02-29T00:00:00Z'), 1)).toEqual(new Date('2029-02-28T00:00:00Z'));
    expect(m.rules.warrantyExpiry(new Date('2028-02-29T00:00:00Z'), 4)).toEqual(new Date('2032-02-29T00:00:00Z'));
    expect(m.rules.warrantyExpiry(new Date('2026-11-30T00:00:00Z'), 10)).toEqual(new Date('2036-11-30T00:00:00Z'));
  });
});

// ---------------------------------------------------------------- hidden vendor data
describe('with the vendor portal switched off', () => {
  it('lists, counts and exports only the owner’s own customers', async () => {
    expect((await m.customers.list({}, { skip: 0, limit: 10 })).items.map((c) => c.id)).toEqual([own.id]);
    expect((await m.customers.stats()).total).toBe(1);
    expect(await m.customers.findMany([own.id, shopClient.id])).toEqual([expect.objectContaining({ id: own.id })]);
    m.featuresConfig.vendorPortal = true;
    expect((await m.customers.stats()).total).toBe(2);
  });

  it('cannot be widened with a vendor filter from the URL', async () => {
    const installations = await m.installationsCollection();
    await installations.insertOne({
      warrantyNumber: 'PPF-2026-90001',
      customerId: new (await import('mongodb')).ObjectId(shopClient.id),
      vehicleId: shopClient.vehicleId,
      vendorId: new (await import('mongodb')).ObjectId(shopClient.vendorId),
      rollId: new (await import('mongodb')).ObjectId(),
      productId,
      installer: 'Ali',
      area: 'Hood',
      metresUsed: 2,
      installedAt: new Date(),
      warrantyExpiresAt: new Date(),
      createdAt: new Date(),
    });
    expect((await m.installations.list({ vendorId: shopClient.vendorId }, { skip: 0, limit: 10 })).total).toBe(0);
    m.featuresConfig.vendorPortal = true;
    expect((await m.installations.list({ vendorId: shopClient.vendorId }, { skip: 0, limit: 10 })).total).toBe(1);
  });
});

// ---------------------------------------------------------------- A, B: phone numbers
describe('customer phone numbers', () => {
  it('are unique per shop: the same car owner can be a client of the owner and of a shop', async () => {
    await expect(customerWithCar('Same person', '+971509999999')).resolves.toBeTruthy(); // owner’s own
    await expect(customerWithCar('Twice', '+971509999999', shopClient.vendorId)).rejects.toThrow(/duplicate/i);
    await expect(customerWithCar('Twice', '+971501234567')).rejects.toThrow(/duplicate/i);
  });

  it('replaces the old global phone index without a moment of no uniqueness', async () => {
    const db = await m.getDb();
    await db.dropDatabase();
    // The schema before this change: phones unique everywhere.
    await db.collection('customers').createIndex({ phone: 1 }, { unique: true });
    vi.spyOn(console, 'log').mockImplementation(() => {});
    await m.ensureSchema(db);
    await m.ensureSchema(db); // idempotent
    const names = (await db.collection('customers').indexes()).map((index) => index.name);
    expect(names).not.toContain('phone_1');
    expect(names).toContain('phone_1_vendorId_1');
  });

  it('are stored as E.164 from the vendor portal too, so spacing cannot create a duplicate', async () => {
    m.featuresConfig.vendorPortal = true;
    mocks.vendor = {
      userId: 'v1',
      email: 'shop@example.com',
      name: 'Shop',
      vendorId: shopClient.vendorId,
      vendor: { id: shopClient.vendorId, shopName: 'Shop A', installers: ['Ali'], active: true },
      mustChangePassword: false,
    };
    const fields = { name: 'New client', email: '', make: 'Nissan', model: 'Patrol', plate: '' };
    expect(await m.createVendorCustomer(null, form({ ...fields, phone: '+971 50-111 2222' }))).toMatchObject({
      ok: true,
    });
    expect((await m.customers.findByPhoneForVendor('+971501112222', shopClient.vendorId))?.name).toBe('New client');
    expect(await m.createVendorCustomer(null, form({ ...fields, phone: '+971501112222' }))).toEqual({
      ok: false,
      message: 'One of your customers already has that phone number.',
    });
    // The owner already has a customer with the shop client's number: the shop is not told.
    expect(await m.createVendorCustomer(null, form({ ...fields, phone: '+971 50 123 4567' }))).toMatchObject({
      ok: true,
    });
  });
});

// ---------------------------------------------------------------- C, D: customers in the admin
describe('admin changes to customers', () => {
  it('never reach a shop’s client: the admin may only view it', async () => {
    m.featuresConfig.vendorPortal = true;
    const details = { id: shopClient.id, name: 'Renamed', phone: '+971509999999', email: '', tags: '' };
    expect(await m.updateCustomer(null, form(details))).toMatchObject({ ok: false });
    expect(await m.addCustomerNote(null, form({ id: shopClient.id, text: 'hello' }))).toMatchObject({ ok: false });
    expect(
      await m.removeCustomerVehicle(null, form({ id: shopClient.id, vehicleId: shopClient.vehicleId })),
    ).toMatchObject({ ok: false });
    const after = (await m.customers.findById(shopClient.id))!;
    expect(after.name).toBe('Shop client');
    expect(after.notes).toEqual([]);
    expect(after.vehicles).toHaveLength(1);
  });

  it('cannot remove a vehicle that a warranty points to', async () => {
    await recordOwnSale();
    expect(await m.removeCustomerVehicle(null, form({ id: own.id, vehicleId: own.vehicleId }))).toEqual({
      ok: false,
      message: 'This vehicle has a warranty, so it cannot be removed.',
    });
    expect((await m.customers.findById(own.id))!.vehicles).toHaveLength(1);
  });

  it('turns a website enquiry into the owner’s own customer, never a shop’s client with that phone', async () => {
    const leads = await m.leadsCollection();
    const { insertedId } = await leads.insertOne({
      type: 'quote',
      status: 'new',
      name: 'Web visitor',
      phone: '+971509999999', // same as the shop's client
      locale: 'en',
      sourcePage: '/en/contact',
      consent: { given: true, at: new Date(), policyVersion: '1' },
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const id = await redirectedId(m.convertLeadToCustomer(null, form({ leadId: insertedId.toHexString() })));
    expect(id).not.toBe(shopClient.id);
    expect((await m.customers.findById(id))?.vendorId).toBeUndefined();
  });
});
