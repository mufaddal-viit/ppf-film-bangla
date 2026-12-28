/**
 * One-time fix: vendor-portal customers used to be saved with the phone number exactly as typed
 * ("050 123 4567"), while the admin panel saves E.164 ("+971501234567"). This rewrites stored
 * numbers to E.164 so "one phone number per shop" compares like with like.
 *
 *   pnpm db:normalize-phones             (dry run: only reports)
 *   pnpm db:normalize-phones --apply     (writes the changes)
 *
 * Never merges customers. A number that would become the same as another customer's in the same
 * shop is listed and left as it is, to be resolved by hand. Run before `pnpm db:setup` builds the
 * per-shop unique index on a database that has vendor customers.
 */
import type { ObjectId } from 'mongodb';
import { loadEnv } from './load-env.mts';

loadEnv();

const apply = process.argv.includes('--apply');
const { getDb, closeDb } = await import('../src/lib/db/client');
const { siteConfig } = await import('../src/lib/config');
const { normalizePhone } = await import('../src/lib/validation/lead-fields');

type Row = { _id: ObjectId; name: string; phone: string; vendorId?: ObjectId };

const customers = (await getDb()).collection<Row>('customers');
const rows = await customers.find({}, { projection: { name: 1, phone: 1, vendorId: 1 } }).toArray();

/** Phones already taken in each shop ('' = the owner's own customers), after the changes so far. */
const taken = new Map<string, Set<string>>();
const shopKey = (row: Row) => row.vendorId?.toHexString() ?? '';
for (const row of rows) {
  if (!taken.has(shopKey(row))) taken.set(shopKey(row), new Set());
  taken.get(shopKey(row))!.add(row.phone);
}

let changed = 0;
const unreadable: Row[] = [];
const collisions: Array<{ row: Row; phone: string }> = [];

for (const row of rows) {
  const phone = normalizePhone(row.phone, siteConfig.locale.phoneRegion);
  if (phone === row.phone) continue;
  if (!phone) {
    unreadable.push(row);
    continue;
  }
  const shop = taken.get(shopKey(row))!;
  if (shop.has(phone)) {
    collisions.push({ row, phone });
    continue;
  }
  shop.delete(row.phone);
  shop.add(phone);
  changed++;
  console.log(`  ${row._id.toHexString()}  ${row.phone}  ->  ${phone}`);
  if (apply) await customers.updateOne({ _id: row._id }, { $set: { phone, updatedAt: new Date() } });
}

console.log(`\n${changed} number(s) ${apply ? 'rewritten' : 'would be rewritten (dry run, add --apply)'}.`);
if (unreadable.length > 0) {
  console.log(`\n${unreadable.length} number(s) are not valid phone numbers; fix these by hand:`);
  for (const row of unreadable) console.log(`  ${row._id.toHexString()}  ${row.phone}`);
}
if (collisions.length > 0) {
  console.log(`\n${collisions.length} number(s) would duplicate another customer of the same shop; left as they are:`);
  for (const { row, phone } of collisions) console.log(`  ${row._id.toHexString()}  ${row.phone}  (as ${phone})`);
}

await closeDb();
process.exit(unreadable.length + collisions.length === 0 ? 0 : 1);
