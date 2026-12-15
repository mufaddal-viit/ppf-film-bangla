/**
 * Guards for search snippets, crawl rules and brand assets, so a content edit cannot quietly
 * produce a cut-off title, a missing share image or a thin page in the sitemap.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/blog', () => ({ getPublishedPosts: async () => [] }));

const { pagesConfig, seoConfig, siteConfig, themeConfig } = await import('@/lib/config');
const { getContent, getSite, ROUTES } = await import('@/lib/content');
const { buildMetadata } = await import('@/lib/seo/metadata');
const { buildLlmsTxt } = await import('@/lib/seo/llms');
const { localBusinessJsonLd, organizationJsonLd } = await import('@/lib/seo/jsonld');
const { oklchToHex } = await import('@/lib/color');
const { default: sitemap } = await import('@/app/sitemap');

const root = path.resolve(import.meta.dirname, '../..');
const fullTitle = (title: string) => seoConfig.titleTemplate.replace('%s', title);
/** Google shows about 60 characters of a title and 155–160 of a description. */
const TITLE_MAX = 60;
const DESCRIPTION_MAX = 160;
const DESCRIPTION_MIN = 100;

describe.each(siteConfig.locale.locales)('search snippets (%s)', (locale) => {
  it('keeps every page title within 60 characters (brand included) and unique', async () => {
    const { pages } = await getContent(locale);
    const titles = Object.values(pages).map((page) => fullTitle(page.seo.title));
    for (const title of titles) expect(title.length, title).toBeLessThanOrEqual(TITLE_MAX);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('gives every indexable page a description of 100–160 characters', async () => {
    const { pages } = await getContent(locale);
    for (const [key, page] of Object.entries(pages)) {
      const { description } = page.seo;
      expect(description.length, `${key}: ${description}`).toBeLessThanOrEqual(DESCRIPTION_MAX);
      if (key !== 'notFound')
        expect(description.length, `${key}: ${description}`).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
    }
  });

  it('describes every section image and points it at a file that exists', async () => {
    const { sections } = await getContent(locale);
    const images = Object.values(sections).flatMap((s) => {
      if (s.key === 'story') return [s.image];
      if (s.key === 'hero' && s.media?.type === 'image') return [s.media.image];
      return [];
    });
    expect(images.length).toBeGreaterThan(0);
    for (const image of images) {
      expect(image.alt.trim().length, image.src).toBeGreaterThan(0);
      expect(existsSync(path.join(root, 'public', image.src)), image.src).toBe(true);
    }
  });
});

describe('copy', () => {
  // Service pages are excluded until the client decides the service line-up.
  const files = [
    'config/site.ts',
    ...siteConfig.locale.locales.flatMap((l) => [
      `content/${l}/index.ts`,
      `content/${l}/sections.ts`,
      `content/${l}/faqs.ts`,
      `content/${l}/messages.json`,
      `content/${l}/legal/privacy-policy.mdx`,
      `content/${l}/legal/terms.mdx`,
    ]),
  ];

  it.each(files)('%s has no copy left over from the template brand', (file) => {
    expect(readFileSync(path.join(root, file), 'utf8')).not.toMatch(/fossil|abilene|texas/i);
  });

  // By the client's request the site publishes no address and no founder. config/site.ts is left
  // out: it keeps the address for the warranty cards only (warrantyCard.address).
  it.each(files.filter((file) => file !== 'config/site.ts'))('%s names no address or founder', (file) => {
    expect(readFileSync(path.join(root, file), 'utf8')).not.toMatch(/al quoz|القوز|mahid|founder-led|بإشراف المؤسس/i);
  });
});

describe('page metadata', () => {
  it('sets canonical, hreflang, keywords and share images', () => {
    const meta = buildMetadata({
      locale: 'en',
      path: '/why-choose-us',
      title: 'Why choose us',
      description: 'Why choose us.',
      keywords: ['PPF Dubai'],
    });
    expect(meta.keywords).toEqual(['PPF Dubai']);
    expect(String(meta.alternates?.canonical)).toMatch(/\/en\/why-choose-us$/);
    expect(Object.keys(meta.alternates?.languages ?? {})).toEqual(['en', 'ar', 'x-default']);
    expect(JSON.stringify(meta.openGraph)).toContain(seoConfig.defaultOgImage.src);
    expect(meta.robots).toBeUndefined();
  });

  it('keeps links followable on a noindex page', () => {
    const meta = buildMetadata({ locale: 'en', path: '/prices', title: 'P', description: 'D', noindex: true });
    expect(meta.robots).toEqual({ index: false, follow: true });
  });
});

describe('sitemap', () => {
  it('lists every indexable page in both languages and leaves noindex pages out', async () => {
    const urls = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(urls).toContain('/en/why-choose-us');
    expect(urls).toContain('/ar/why-choose-us');
    expect(urls).toContain('/en/warranty');
    expect(urls).not.toContain('/ar/warranty');
    for (const page of ['gallery', 'prices'] as const) {
      if (pagesConfig[page].noindex) expect(urls).not.toContain(`/en${ROUTES[page]}`);
    }
    expect(new Set(urls).size).toBe(urls.length);
  });
});

describe('structured data and llms.txt', async () => {
  const site = await getSite('en');
  const opts = { siteUrl: 'https://phantom-ppf.com', pageUrl: 'https://phantom-ppf.com/en', image: 'x', logo: 'y' };

  it('marks up the real business without location or founder: hours, profiles', () => {
    const business = localBusinessJsonLd(site, { ...opts, reviews: null });
    for (const key of ['address', 'geo', 'hasMap', 'areaServed']) expect(business).not.toHaveProperty(key);
    expect(business.sameAs).toEqual(siteConfig.social.map((s) => s.url));
    const org = organizationJsonLd(site, opts);
    expect(org).not.toHaveProperty('founder');
    expect(org.contactPoint).not.toHaveProperty('areaServed');
  });

  it('leaves out AggregateRating while the review count is unknown', () => {
    const noCount = { ...site, facts: { ...site.facts, rating: { value: 4.9, source: 'Google' } } };
    const data = localBusinessJsonLd(noCount, { ...opts, reviews: [] });
    expect(data).not.toHaveProperty('aggregateRating');
  });

  it('gives AI assistants the key facts and only indexable pages', async () => {
    const content = await getContent('en');
    const text = buildLlmsTxt({ site, content, url: (p) => `https://phantom-ppf.com/en${p}`, otherLocales: [] });
    expect(text).not.toMatch(/Founder:|Address:|Map:|Areas served:/);
    expect(text).toContain('Rating: 4.9/5 on Google');
    expect(text).toContain(site.phone.display);
    if (pagesConfig.gallery.noindex) expect(text).not.toContain(ROUTES.gallery);
  });
});

describe('brand assets', () => {
  it('ships the favicon set and manifest icons', () => {
    for (const file of [
      'src/app/favicon.ico',
      'src/app/icon.png',
      'src/app/apple-icon.png',
      'public/brand/icon-192.png',
      'public/brand/icon-512.png',
      'public/brand/icon-maskable-512.png',
    ]) {
      expect(existsSync(path.join(root, file)), file).toBe(true);
    }
  });

  it('has a 1200x630 share image matching config/seo.ts', async () => {
    const meta = await sharp(path.join(root, 'public', seoConfig.defaultOgImage.src)).metadata();
    expect([meta.width, meta.height]).toEqual([seoConfig.defaultOgImage.width, seoConfig.defaultOgImage.height]);
  });

  it('gives theme-color and the manifest a plain hex colour', () => {
    expect(oklchToHex('oklch(0 0 0)')).toBe('#000000');
    expect(oklchToHex('oklch(1 0 0)')).toBe('#ffffff');
    expect(oklchToHex('#123456')).toBeNull();
    for (const theme of Object.values(themeConfig.themes)) {
      for (const tokens of Object.values(theme.modes)) {
        if (tokens) expect(oklchToHex(tokens.background) ?? tokens.background).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });
});
