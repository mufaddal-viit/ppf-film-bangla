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
      { key: 'showcase', enabled: true, contentRef: 'home-showcase' },
      { key: 'trustStrip', enabled: true, contentRef: 'home-trust' },
      // Products straight after the trust band (02 /), then the film itself (03 /).
      { key: 'servicesGrid', enabled: true, contentRef: 'home-services' },
      { key: 'climate', enabled: true, contentRef: 'home-features' },
      { key: 'climate', enabled: true, contentRef: 'home-technology' },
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
      // Who we are, who leads it, how we work, what we promise, then contact.
      { key: 'story', enabled: true, contentRef: 'home-about' },
      { key: 'story', enabled: true, contentRef: 'home-founder' },
      { key: 'whyChooseUs', enabled: true, contentRef: 'home-why' },
      { key: 'facility', enabled: true, contentRef: 'home-promise' },
      { key: 'contactCta', enabled: true, contentRef: 'home-contact' },
    ],
  },
  contact: {
    sections: [{ key: 'contactCta', enabled: true, contentRef: 'contact-form' }],
  },
} satisfies PagesConfig;
