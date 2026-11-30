/**
 * Read-only check: lists installations whose customer does not belong to the shop that recorded
 * them. Before the tenant-isolation fix (Nov 2026) a vendor could record a warranty on another
 * shop's customer, or on a retail customer of the owner, and download that customer's details.
 *
 *   pnpm db:check-tenants                      (local database)
 *   MONGODB_URI="mongodb+srv://..." MONGODB_DB="ppf" pnpm db:check-tenants
 *
 * Changes nothing. Exit code 1 when suspicious installations are found.
 */
import { loadEnv } from './load-env.mts';

loadEnv();

const { getDb, closeDb } = await import('../src/lib/db/client');
/** Collection names, as in src/lib/db/collections.ts. */
const COLLECTIONS = { installations: 'installations', customers: 'customers', vendors: 'vendors' } as const;

const db = await getDb();
const rows = await db
  .collection(COLLECTIONS.installations)
  .aggregate<{ warrantyNumber: string; createdAt: Date; shop?: string; customer?: string; customerShop?: string }>([
    { $lookup: { from: COLLECTIONS.customers, localField: 'customerId', foreignField: '_id', as: 'customer' } },
    { $unwind: { path: '$customer', preserveNullAndEmptyArrays: true } },
    // Suspicious: the customer belongs to another shop than the installation. An owner sale (no
    // shop) on an owner's customer (no shop) is fine: both sides are null.
    {
      $match: {
        $expr: { $ne: [{ $ifNull: ['$customer.vendorId', null] }, { $ifNull: ['$vendorId', null] }] },
      },
    },
    { $lookup: { from: COLLECTIONS.vendors, localField: 'vendorId', foreignField: '_id', as: 'shop' } },
    {
      $lookup: { from: COLLECTIONS.vendors, localField: 'customer.vendorId', foreignField: '_id', as: 'customerShop' },
    },
    {
      $project: {
        _id: 0,
        warrantyNumber: 1,
        createdAt: 1,
        shop: { $first: '$shop.shopName' },
        customer: '$customer.name',
        customerShop: { $first: '$customerShop.shopName' },
      },
    },
    { $sort: { createdAt: 1 } },
  ])
  .toArray();

if (rows.length === 0) {
  console.log('✓ Every installation belongs to a customer of the shop that recorded it.');
} else {
  console.log(`✗ ${rows.length} installation(s) recorded on a customer of another shop:\n`);
  for (const row of rows) {
    const owner =
      row.customer === undefined
        ? 'customer deleted'
        : `${row.customer}, ${row.customerShop ? `customer of ${row.customerShop}` : 'retail customer of the owner'}`;
    console.log(
      `  ${row.warrantyNumber}  ${row.createdAt.toISOString().slice(0, 10)}  recorded by ${row.shop ?? 'the owner'}  ->  ${owner}`,
    );
  }
  console.log('\nReview these with the shops involved; void any that were not real installations.');
}

await closeDb();
process.exit(rows.length === 0 ? 0 : 1);
