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
  // "Why choose us", served at /why-choose-us (the page key stays "about"). Written for search and
  // AI answers: what we do, the numbers, why us, how we work, film types, our promise, FAQs, contact.
  about: {
    sections: [
      { key: 'story', enabled: true, contentRef: 'why-intro' },
      { key: 'trustStrip', enabled: true, contentRef: 'why-numbers' },
      { key: 'whyChooseUs', enabled: true, contentRef: 'why-reasons' },
      { key: 'process', enabled: true, contentRef: 'why-process' },
      { key: 'whyChooseUs', enabled: true, contentRef: 'why-ppf' },
      { key: 'facility', enabled: true, contentRef: 'home-promise' },
      { key: 'faq', enabled: true, contentRef: 'why-faq' },
      { key: 'contactCta', enabled: true, contentRef: 'home-contact' },
    ],
  },
  contact: {
    sections: [{ key: 'contactCta', enabled: true, contentRef: 'contact-form' }],
  },
} satisfies PagesConfig;
