import type { SiteConfig } from '../src/lib/config/schema';

/**
 * Business identity. Facts come from the client's previous site (ppfphantom.com) and were approved
 * on 2026-12-01. These values feed the pages, LocalBusiness JSON-LD and llms.txt, so keep them
 * identical to the Google Business Profile (name, phone, hours).
 *
 * By the client's request (2026-12-15) the site publishes no address, map, service area or
 * founder: contact.address, geo, mapUrl, mapEmbedUrl, areaServed and business.founder are left out.
 * The warranty cards still print the business address (warrantyCard.address), at the client's request.
 */
export const site = {
  business: {
    name: 'Phantom PPF',
    shortName: 'Phantom',
    // Trade-licence name not supplied yet.
    legalName: 'Phantom PPF',
    schemaType: 'AutomotiveBusiness',
    logo: { src: '/brand/logo-phantom.png', width: 787, height: 246 },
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
    phone: '+971523656678',
    whatsapp: '+971523656678',
    email: 'ahadbk@gmail.com',
  },
  // Only on the owner's own warranty cards (PDF and the online card check), never on the website pages.
  warrantyCard: { address: 'Al Quoz Industrial Area 2, Dubai' },
  hours: [
    {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      opens: '09:00',
      closes: '21:00',
    },
  ],
  social: [
    { platform: 'instagram', url: 'https://www.instagram.com/phantom_ppf_/' },
    { platform: 'facebook', url: 'https://www.facebook.com/profile.php?id=100089555174705' },
  ],
  paymentMethods: [],
  facts: {
    warrantyYearsMax: 12,
    jobsCompleted: 1000,
    yearsOfExperience: 7,
    // Google's review count is not known yet, so no AggregateRating markup is produced.
    rating: { value: 4.9, source: 'Google' },
  },
} satisfies SiteConfig;
