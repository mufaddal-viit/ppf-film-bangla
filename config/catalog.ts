import type { Catalog } from '../src/lib/config/schema';

/**
 * Priced packages (the prices page). Each names a product id from config/products.ts as its
 * serviceSlug; its text lives in content/{locale}/index.ts. The products themselves are in
 * config/products.ts.
 */
export const catalog = {
  packages: [],
} satisfies Catalog;
