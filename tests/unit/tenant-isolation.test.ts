/**
 * Tenant isolation in the vendor portal, against a real (in-memory) MongoDB: the shop id must be
 * part of every query, so these tests run the actual actions and repositories, not mocks.
 */
import type { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ session: null as null | Record<string, unknown> }));

vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('@/lib/vendor/session', () => ({
  requireVendorSession: async () => mocks.session,
  getVendorSession: async () => mocks.session,
}));
vi.mock('@/lib/security/request', () => ({
  getRequestMeta: async () => ({ ip: '203.0.113.9', origin: 'https://www.example.ae', host: 'www.example.ae' }),
  isAllowedOrigin: () => true,
}));

let mongod: MongoMemoryServer;
let today: string;
// Loaded after the database is up, because the env module reads MONGODB_URI when imported.
let repos: Awaited<ReturnType<typeof loadModules>>;

async function loadModules() {
  const [customers, installations, rolls, vendors, products, client, actions] = await Promise.all([
    import('@/lib/db/repositories/customer.repository'),
    import('@/lib/db/repositories/installation.repository'),
    import('@/lib/db/repositories/roll.repository'),
    import('@/lib/db/repositories/vendor.repository'),
    import('@/lib/db/repositories/product.repository'),
    import('@/lib/db/client'),
    Promise.all([import('@/lib/vendor/customers'), import('@/lib/vendor/installations')]),
  ]);
  return {
    customers: customers.customerRepository,
    MAX_VEHICLES: customers.MAX_VEHICLES,
    installations: installations.installationRepository,
    rolls: rolls.rollRepository,
    vendors: vendors.vendorRepository,
    products: products.productRepository,
    closeDb: client.closeDb,
    getDb: client.getDb,
    addVehicle: actions[0].addVendorCustomerVehicle,
    recordInstallation: actions[1].recordInstallation,
  };
}

beforeAll(async () => {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri();
  process.env.MONGODB_DB = 'tenant-isolation-test';
  repos = await loadModules();
  // The vendor portal is the pro version; these tests cover it switched on.
  (await import('@/lib/config')).featuresConfig.vendorPortal = true;
  today = (await import('@/lib/warranty/rules')).businessToday();
}, 120_000);

afterAll(async () => {
  await repos?.closeDb();
  await mongod?.stop();
});

// ---------------------------------------------------------------- fixtures
type Shop = { vendorId: string; rollId: string; customerId: string; vehicleId: string };
let shopA: Shop;
let shopB: Shop;
let productId: string;

async function createShop(name: string, lot: string, phone: string): Promise<Shop> {
  const { id: vendorId } = await repos.vendors.create({
    shopName: name,
    contactName: 'Owner',
    email: `${lot.toLowerCase()}@example.com`,
    phone: '+971500000000',
    address: 'Al Quoz, Dubai',
    installers: ['Ali'],
  });
  const { id: rollId } = await repos.rolls.create({ vendorId, productId, lotNumber: lot, widthCm: 152, lengthM: 15 });
  const { id: customerId } = await repos.customers.create({
    name: `${name} client`,
    phone,
    tags: [],
    marketingOptIn: false,
    vehicles: [{ make: 'Toyota', model: 'Land Cruiser' }],
    vendorId,
  });
  const customer = await repos.customers.findById(customerId);
  return { vendorId, rollId, customerId, vehicleId: customer!.vehicles[0]!.id };
}

function signInAs(shop: Shop) {
  mocks.session = {
    userId: `user-of-${shop.vendorId}`,
    email: 'staff@example.com',
    name: 'Shop staff',
    vendorId: shop.vendorId,
    vendor: { id: shop.vendorId, shopName: 'Shop', installers: ['Ali'], active: true },
    mustChangePassword: false,
  };
}

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const installationForm = (customer: Shop, roll: Shop) =>
  form({
    customerId: customer.customerId,
    vehicleId: customer.vehicleId,
    rollId: roll.rollId,
    installer: 'Ali',
    area: 'Full front',
    metresUsed: '2',
    installedAt: today,
  });

const usedM = async (rollId: string) => (await repos.rolls.findById(rollId))!.usedM;
const vehicleCount = async (customerId: string) => (await repos.customers.findById(customerId))!.vehicles.length;

beforeEach(async () => {
  await (await repos.getDb()).dropDatabase();
  ({ id: productId } = await repos.products.create({
    name: 'Fossil',
    finish: 'Gloss',
    warrantyYears: 10,
    description: '',
    active: true,
  }));
  shopA = await createShop('Shop A', 'LOT-A', '+971501111111');
  shopB = await createShop('Shop B', 'LOT-B', '+971502222222');
});

// ---------------------------------------------------------------- tests
describe('adding a vehicle in the vendor portal', () => {
  const vehicle = { make: 'Nissan', model: 'Patrol' };

  it('works on the shop’s own customer', async () => {
    signInAs(shopA);
    const result = await repos.addVehicle({ ok: true, message: '' }, form({ id: shopA.customerId, ...vehicle }));
    expect(result?.ok).toBe(true);
    expect(await vehicleCount(shopA.customerId)).toBe(2);
  });

  it('refuses another shop’s customer with the same answer as a missing one, and changes nothing', async () => {
    signInAs(shopB);
    const other = await repos.addVehicle({ ok: true, message: '' }, form({ id: shopA.customerId, ...vehicle }));
    const missing = await repos.addVehicle({ ok: true, message: '' }, form({ id: 'f'.repeat(24), ...vehicle }));
    expect(other).toEqual({ ok: false, message: 'Customer not found.' });
    expect(missing).toEqual(other);
    expect(await vehicleCount(shopA.customerId)).toBe(1);
  });

  it(`stops at ${20} vehicles per customer`, async () => {
    signInAs(shopA);
    for (let i = await vehicleCount(shopA.customerId); i < repos.MAX_VEHICLES; i++) {
      expect(await repos.customers.addVehicleForVendor(shopA.customerId, shopA.vendorId, vehicle)).toBe(true);
    }
    const result = await repos.addVehicle({ ok: true, message: '' }, form({ id: shopA.customerId, ...vehicle }));
    expect(result).toEqual({ ok: false, message: `A customer can have at most ${repos.MAX_VEHICLES} vehicles.` });
    expect(await vehicleCount(shopA.customerId)).toBe(repos.MAX_VEHICLES);
  });

  it('applies the same cap in the admin panel, which never changes a shop’s client', async () => {
    const { id } = await repos.customers.create({
      name: 'Own customer',
      phone: '+971503333333',
      tags: [],
      marketingOptIn: false,
    });
    for (let i = 0; i < repos.MAX_VEHICLES; i++) {
      expect(await repos.customers.addVehicle(id, vehicle)).toMatch(/^[0-9a-f-]{36}$/);
    }
    expect(await repos.customers.addVehicle(id, vehicle)).toBeNull();
    expect(await repos.customers.addVehicle(shopA.customerId, vehicle)).toBeNull();
    expect(await vehicleCount(shopA.customerId)).toBe(1);
  });
});

describe('recording an installation in the vendor portal', () => {
  it('works with the shop’s own customer and roll, and uses the film', async () => {
    signInAs(shopA);
    const result = await repos.recordInstallation({ ok: true, message: '' }, installationForm(shopA, shopA));
    expect(result?.ok).toBe(true);
    expect(await usedM(shopA.rollId)).toBe(2);
    expect(await repos.installations.listForVendor(shopA.vendorId)).toHaveLength(1);
  });

  it('refuses another shop’s customer: no warranty, no film used', async () => {
    signInAs(shopB);
    const result = await repos.recordInstallation({ ok: true, message: '' }, installationForm(shopA, shopB));
    expect(result).toEqual({ ok: false, message: 'That customer no longer exists.' });
    expect(await usedM(shopB.rollId)).toBe(0);
    expect(await repos.installations.listForCustomer(shopA.customerId)).toHaveLength(0);
  });

  it('refuses another shop’s roll', async () => {
    signInAs(shopB);
    const result = await repos.recordInstallation({ ok: true, message: '' }, installationForm(shopB, shopA));
    expect(result?.ok).toBe(false);
    expect(await usedM(shopA.rollId)).toBe(0);
  });

  it('puts the film back on the roll when the installation cannot be saved', async () => {
    signInAs(shopA);
    const spy = vi.spyOn(repos.installations, 'create').mockRejectedValueOnce(new Error('database down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = await repos.recordInstallation({ ok: true, message: '' }, installationForm(shopA, shopA));
    expect(result?.ok).toBe(false);
    expect(await usedM(shopA.rollId)).toBe(0);
    spy.mockRestore();
  });
});

describe('vendor-scoped queries', () => {
  it('never return another shop’s rows', async () => {
    signInAs(shopA);
    await repos.recordInstallation({ ok: true, message: '' }, installationForm(shopA, shopA));
    const [installation] = await repos.installations.listForVendor(shopA.vendorId);

    expect(await repos.customers.findByIdForVendor(shopA.customerId, shopB.vendorId)).toBeNull();
    expect(await repos.customers.findManyForVendor([shopA.customerId, shopB.customerId], shopB.vendorId)).toEqual([
      expect.objectContaining({ id: shopB.customerId }),
    ]);
    expect(await repos.installations.findByIdForVendor(installation!.id, shopB.vendorId)).toBeNull();
    expect(await repos.installations.listForCustomer(shopA.customerId, shopB.vendorId)).toEqual([]);
    expect(await repos.rolls.findByIdForVendor(shopA.rollId, shopB.vendorId)).toBeNull();
    expect(await repos.rolls.deductMetres(shopA.rollId, shopB.vendorId, 1)).toBe(false);
    expect(await usedM(shopA.rollId)).toBe(2);
  });
});
