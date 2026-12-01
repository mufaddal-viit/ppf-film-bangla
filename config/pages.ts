import type { PagesConfig } from '../src/lib/config/schema';

/**
 * Section order per page. Reorder, disable, or add entries here; no code change needed.
 * contentRef points to an entry in content/{locale}/sections.ts.
 * `noindex: true` keeps a page out of search results and the sitemap.
 */
export const pages = {
  home: {
    sections: [
      { key: 'hero', enabled: true, contentRef: 'home-hero' },
      { key: 'story', enabled: true, contentRef: 'home-about' },
      { key: 'servicesGrid', enabled: true, contentRef: 'home-services' },
      { key: 'whyChooseUs', enabled: true, contentRef: 'home-why' },
      { key: 'story', enabled: true, contentRef: 'home-founder' },
      { key: 'contactCta', enabled: true, contentRef: 'home-contact' },
    ],
  },
  services: {
    sections: [
      { key: 'servicesGrid', enabled: true, contentRef: 'home-services' },
      { key: 'contactCta', enabled: true, contentRef: 'home-contact' },
    ],
  },
  // No project photos or price list are published yet: reachable, but out of the menu and of search.
  gallery: {
    noindex: true,
    sections: [{ key: 'contactCta', enabled: true, contentRef: 'home-contact' }],
  },
  prices: {
    noindex: true,
    sections: [
      { key: 'servicesGrid', enabled: true, contentRef: 'home-services' },
      { key: 'contactCta', enabled: true, contentRef: 'home-contact' },
    ],
  },
  about: {
    sections: [
      { key: 'story', enabled: true, contentRef: 'home-about' },
      { key: 'story', enabled: true, contentRef: 'home-founder' },
      { key: 'whyChooseUs', enabled: true, contentRef: 'home-why' },
      { key: 'contactCta', enabled: true, contentRef: 'home-contact' },
    ],
  },
  contact: {
    sections: [{ key: 'contactCta', enabled: true, contentRef: 'contact-form' }],
  },
} satisfies PagesConfig;
