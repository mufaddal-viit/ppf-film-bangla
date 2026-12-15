/** Routes, locales and widths covered by the responsive audit (tests/responsive). */

export const LOCALES = ['en', 'ar'] as const;

export const ROUTES = [
  { name: 'home', path: '' },
  { name: 'services', path: '/services' },
  { name: 'service-detail', path: '/services/apex-gloss-ppf' },
  { name: 'why-choose-us', path: '/why-choose-us' },
  { name: 'blog', path: '/blog' },
  { name: 'blog-post', path: '/blog/ppf-vs-ceramic-coating' },
  { name: 'contact', path: '/contact' },
  { name: 'warranty', path: '/warranty' },
  { name: 'privacy', path: '/privacy-policy' },
  { name: 'terms', path: '/terms' },
] as const;

/** Full matrix from the responsive rules. AUDIT_WIDTHS=360,390,768,1440 narrows it (the per-change check). */
const ALL_WIDTHS = [360, 390, 430, 768, 900, 1024, 1440];

export const WIDTHS = process.env.AUDIT_WIDTHS
  ? process.env.AUDIT_WIDTHS.split(',').map((w) => Number(w.trim()))
  : ALL_WIDTHS;

export const VIEWPORT_HEIGHT = (width: number) => (width < 768 ? 844 : width < 1024 ? 1024 : 900);

/** Width at which image weight is measured (a typical phone). */
export const IMAGE_WIDTH = 390;
export const IMAGE_BUDGET_BYTES = 150 * 1024;
export const MIN_TAP = 44;
