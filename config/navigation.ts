import type { NavigationConfig } from '../src/lib/config/schema';

/** Labels are keys into content/{locale}/messages.json under "nav". */
export const navigation = {
  header: [
    { labelKey: 'services', href: { servicesMenu: true } },
    { labelKey: 'about', href: { route: '/why-choose-us' } },
    { labelKey: 'blog', href: { route: '/blog' } },
    { labelKey: 'contact', href: { route: '/contact' } },
  ],
  footer: [
    // Filled from config/products.ts, so a new product appears here without editing this file.
    { titleKey: 'services', products: true, links: [] },
    {
      titleKey: 'company',
      links: [
        { labelKey: 'about', href: { route: '/why-choose-us' } },
        { labelKey: 'allServices', href: { route: '/services' } },
        { labelKey: 'blog', href: { route: '/blog' } },
        { labelKey: 'contact', href: { route: '/contact' } },
        { labelKey: 'warranty', href: { route: '/warranty' } },
      ],
    },
  ],
  legal: [
    { labelKey: 'privacy', href: { route: '/privacy-policy' } },
    { labelKey: 'terms', href: { route: '/terms' } },
  ],
} satisfies NavigationConfig;
