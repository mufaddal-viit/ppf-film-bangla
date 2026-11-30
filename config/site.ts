import type { SiteConfig } from '../src/lib/config/schema';

/** Business identity: the Phantom PPF brand, with the address and phone taken from getfossil.com. */
export const site = {
  business: {
    name: 'Phantom PPF',
    shortName: 'Phantom',
    legalName: 'Phantom PPF',
    schemaType: 'AutomotiveBusiness',
    logo: { src: '/brand/logo-phantom.png', width: 141, height: 44 },
    priceRange: '$$',
  },
  locale: {
    locales: ['en', 'ar'],
    defaultLocale: 'en',
    rtlLocales: ['ar'],
    currency: 'AED',
    timezone: 'Asia/Dubai',
    phoneRegion: 'AE',
  },
  contact: {
    phone: '+971501234567',
    // Fossil lists no WhatsApp number; WhatsApp links are switched off in config/integrations.ts.
    whatsapp: '+971501234567',
    email: 'info@getfossil.com',
    address: {
      street: 'Industrial Area',
      area: '#604',
      city: 'Dubai',
      emirate: 'Dubai',
      country: 'AE',
    },
    // Abilene city centre: the site gives a street address but no coordinates.
    geo: { lat: 32.4487, lng: -99.7331 },
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=2438+Industrial+Blvd+%23604%2C+Abilene%2C+TX',
    mapEmbedUrl: 'https://www.google.com/maps?q=2438+Industrial+Blvd+%23604%2C+Abilene%2C+TX&output=embed',
    areaServed: ['UAE'],
  },
  // Opening hours are not published on getfossil.com.
  hours: [],
  social: [],
  paymentMethods: [],
  facts: {
    warrantyYearsMax: 10,
    jobsCompleted: 0,
    rating: null,
  },
} satisfies SiteConfig;
