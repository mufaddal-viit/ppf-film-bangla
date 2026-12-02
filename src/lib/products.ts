import { z } from 'zod';
import { productsConfig } from '@/lib/config';
import type { Product } from '@/lib/config/schema';

export type { Product };

/** A product that can be sold now: on sale, so its warranty length is set. */
export type ProductOnSale = Product & { warrantyYears: number };

/**
 * The films the business sells, from config/products.ts (not the database). Sales and rolls store
 * a product's `id`; a sale also keeps the name and finish it was sold with, so its warranty card
 * never changes when the file does.
 */
export const products: readonly Product[] = productsConfig;

const byId = new Map(products.map((product) => [product.id, product]));

/** Any product, retired ones included, so past sales still find theirs. */
export function findProduct(id: string | undefined): Product | undefined {
  return id === undefined ? undefined : byId.get(id);
}

/** The products that can be chosen on a new sale or roll. */
export function productsOnSale(): ProductOnSale[] {
  return products.filter(isOnSale);
}

/** On sale. The warranty test only narrows the type: config/products.ts already requires it. */
export function isOnSale(product: Product): product is ProductOnSale {
  return product.onSale && product.warrantyYears !== null;
}

/** A product id from a form. Whether it exists and is on sale is checked by the action. */
export const productIdSchema = z.string().regex(/^[a-z0-9-]{1,60}$/, 'Choose a product.');

type SoldRecord = { productId: string; productName?: string; productFinish?: string };

/** The product as it was sold; records that did not keep it fall back to config/products.ts. */
export function soldProduct({
  productId,
  productName,
  productFinish,
}: SoldRecord): { name: string; finish: string } | null {
  if (productName) return { name: productName, finish: productFinish ?? '' };
  const product = findProduct(productId);
  return product ? { name: product.name, finish: product.finish } : null;
}

/** Product name for a list row, or a dash when it cannot be found. */
export function productLabel(record: SoldRecord): string {
  return soldProduct(record)?.name ?? '—';
}
