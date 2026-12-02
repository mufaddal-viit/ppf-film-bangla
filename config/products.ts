import type { ProductInput } from '../src/lib/config/schema';

/**
 * The films Phantom PPF sells: the single source of truth for the website (/services and each
 * /services/{id} page), the admin sale forms, stock, and the warranty cards. Website text (specs,
 * descriptions, Arabic names, SEO) lives in content/en/products.ts and content/ar/products.ts,
 * one entry per product with the same id.
 *
 * Rules:
 * - `id` is permanent once a product has been sold: sales store it, and it is the web address.
 *   To stop selling a product, set `onSale: false` instead of deleting it, so past warranty
 *   cards and the installations list still find it.
 * - `name` and `finish` are printed on warranty cards in English (PDF font: no Arabic). Names
 *   must be unique.
 * - `warrantyYears` sets the expiry date of each new sale. Cards already issued keep the
 *   name, finish and expiry they were sold with.
 * - `comingSoon: true` (with `onSale: false`) lists a product on the website before it can be
 *   sold; `warrantyYears` may be null until launch.
 *
 * Images are stand-in car photos (no product names on them) until real product photos are added.
 */
const showcase = (n: number) => ({ src: `/images/showcase/${n}.jpg`, width: 1920, height: 1080 });

export const products = [
  {
    id: 'apex-gloss-ppf',
    name: 'Phantom Apex 8.5 mil PPF',
    finish: 'Gloss',
    warrantyYears: 12,
    onSale: true,
    icon: 'shield-check',
    priceFrom: null,
    turnaround: null,
    image: showcase(2),
  },
  {
    id: 'opal-gloss-ppf',
    name: 'Phantom Opal 7.5 mil PPF',
    finish: 'Gloss',
    warrantyYears: 5,
    onSale: true,
    icon: 'shield',
    priceFrom: null,
    turnaround: null,
    image: showcase(3),
  },
  {
    id: 'opal-matte-ppf',
    name: 'Phantom Opal 7.5 mil Matte PPF',
    finish: 'Matte',
    warrantyYears: 5,
    onSale: true,
    icon: 'palette',
    priceFrom: null,
    turnaround: null,
    image: showcase(4),
  },
  {
    id: 'tpu-lifetime-protection-pcu',
    name: 'Phantom TPU Lifetime Protection and PCU',
    finish: 'Gloss',
    warrantyYears: null,
    onSale: false,
    comingSoon: true,
    icon: 'sparkles',
    priceFrom: null,
    turnaround: null,
    image: { src: '/images/facility/3.jpg', width: 1200, height: 800 },
  },
] satisfies ProductInput[];
