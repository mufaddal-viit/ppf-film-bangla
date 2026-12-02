/**
 * One-time clean-up after products moved from the database to config/products.ts. Installations
 * and rolls recorded before then point at a database product (an ObjectId), which nothing reads
 * any more, so they show "—" or "Removed product". There was only demo data at the time, so this
 * deletes them rather than mapping them to the new products.
 *
 *   pnpm db:clear-legacy-products             (dry run: only reports)
 *   pnpm db:clear-legacy-products --apply     (deletes them)
 *
 * The products collection itself is left alone. Stored vehicle photos and warranty card files of
 * the deleted installations stay in R2; they are no longer linked from anywhere.
 */
import { loadEnv } from './load-env.mts';

loadEnv();

const apply = process.argv.includes('--apply');
const { getDb, closeDb } = await import('../src/lib/db/client');

const db = await getDb();
const legacy = { productId: { $type: 'objectId' as const } };

for (const name of ['installations', 'rolls']) {
  const collection = db.collection(name);
  const count = await collection.countDocuments(legacy);
  if (apply && count > 0) await collection.deleteMany(legacy);
  console.log(`${name}: ${count} ${apply ? 'deleted' : 'would be deleted (dry run, add --apply)'}`);
}

await closeDb();
