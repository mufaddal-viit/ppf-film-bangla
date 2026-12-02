/**
 * config/products.ts is the single list of products for the website, the admin and warranty cards.
 * These guards catch a broken edit of that file or of content/{locale}/products.ts before deploy.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/blog', () => ({ getPublishedPosts: async () => [] }));

const { catalogConfig, productsConfig, seoConfig, siteConfig } = await import('@/lib/config');
const { productsConfigSchema } = await import('@/lib/config/schema');
const { getContent, getNavigation } = await import('@/lib/content');
const { findProduct, productIdSchema, productLabel, productsOnSale, soldProduct } = await import('@/lib/products');

const onSale = productsConfig.filter((p) => p.onSale);
const listed = productsConfig.filter((p) => p.onSale || p.comingSoon);
const sample = productsConfig[0]!;

describe('config/products.ts', () => {
  it('lists between one and a handful of valid products with permanent ids', () => {
    expect(onSale.length).toBeGreaterThan(0);
    for (const product of productsConfig) expect(productIdSchema.safeParse(product.id).success, product.id).toBe(true);
  });

  it('rejects duplicate ids or names, no product on sale, and a warranty out of range', () => {
    const other = { ...sample, id: 'other', name: 'Other film' };
    expect(productsConfigSchema.safeParse([sample, { ...other, id: sample.id }]).success).toBe(false);
    expect(productsConfigSchema.safeParse([sample, { ...other, name: sample.name.toUpperCase() }]).success).toBe(false);
    expect(productsConfigSchema.safeParse([{ ...sample, onSale: false }]).success).toBe(false);
    for (const warrantyYears of [0, 2.5, 26]) {
      expect(productsConfigSchema.safeParse([{ ...sample, warrantyYears }]).success, String(warrantyYears)).toBe(false);
    }
    expect(productsConfigSchema.safeParse([sample, other]).success).toBe(true);
  });

  it('allows a coming-soon product without a warranty, but never one on sale', () => {
    const soon = { ...sample, id: 'soon', name: 'Soon film', onSale: false, comingSoon: true, warrantyYears: null };
    expect(productsConfigSchema.safeParse([sample, soon]).success).toBe(true);
    expect(productsConfigSchema.safeParse([sample, { ...soon, onSale: true }]).success).toBe(false);
    expect(productsConfigSchema.safeParse([sample, { ...soon, onSale: true, comingSoon: false }]).success).toBe(false);
  });

  it('puts the products on sale and coming soon on the website, in file order', () => {
    expect(catalogConfig.services.map((s) => s.slug)).toEqual(listed.map((p) => p.id));
  });
});

describe('product lookups', () => {
  it('finds any product by id, retired ones included, and lists only those on sale', () => {
    expect(findProduct(sample.id)).toBe(sample);
    expect(findProduct('no-such-film')).toBeUndefined();
    expect(findProduct(undefined)).toBeUndefined();
    expect(productsOnSale().map((p) => p.id)).toEqual(onSale.map((p) => p.id));
  });

  it('prefers the name and finish stored on a sale over the current config', () => {
    expect(soldProduct({ productId: sample.id, productName: 'Old name', productFinish: 'Satin' })).toEqual({
      name: 'Old name',
      finish: 'Satin',
    });
    expect(soldProduct({ productId: sample.id })).toEqual({ name: sample.name, finish: sample.finish });
    // Sales recorded when products were in the database hold an ObjectId string.
    expect(soldProduct({ productId: '65a1b2c3d4e5f60718293a4b' })).toBeNull();
    expect(productLabel({ productId: '65a1b2c3d4e5f60718293a4b' })).toBe('—');
  });
});

describe.each(siteConfig.locale.locales)('product pages (%s)', (locale) => {
  it('has website text for every listed product, with snippets that fit in search results', async () => {
    const { services } = await getContent(locale);
    expect(services.map((s) => s.slug)).toEqual(listed.map((p) => p.id));
    const titles = services.map((s) => seoConfig.titleTemplate.replace('%s', s.seo.title));
    for (const title of titles) expect(title.length, title).toBeLessThanOrEqual(60);
    expect(new Set(titles).size).toBe(titles.length);
    for (const { seo, slug } of services) {
      expect(seo.description.length, `${slug}: ${seo.description}`).toBeGreaterThanOrEqual(100);
      expect(seo.description.length, `${slug}: ${seo.description}`).toBeLessThanOrEqual(160);
    }
  });

  it('lists every listed product in the header menu and the footer', async () => {
    const { services } = await getContent(locale);
    const nav = await getNavigation(locale);
    const hrefs = services.map((s) => s.href);
    const menu = nav.header.find((item) => item.children)!.children!.map((c) => c.href);
    expect(menu).toEqual(expect.arrayContaining(hrefs));
    expect(nav.footer.flatMap((group) => group.links.map((l) => l.href))).toEqual(expect.arrayContaining(hrefs));
  });
});
