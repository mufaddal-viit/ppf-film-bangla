import type { SiteConfig } from '../src/lib/config/schema';

/**
 * Business identity. Facts come from the client's previous site (ppfphantom.com) and were approved
 * on 2026-12-01. These values feed the pages, LocalBusiness JSON-LD and llms.txt, so keep them
 * identical to the Google Business Profile (name, address, phone, hours).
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
    founder: { name: 'Mahid' },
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
    // English, for structured data. The visible, translated address lives in content/{locale}/index.ts.
    // The building number is not supplied yet: the area is where the Google Maps pin lies.
    address: {
      area: 'Al Quoz Industrial Area 2',
      city: 'Dubai',
      emirate: 'Dubai',
      country: 'AE',
    },
    geo: { lat: 25.138812984908697, lng: 55.24091577102599 },
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Phantom%20Ppf%20Dubai',
    mapEmbedUrl:
      'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3611.9076463563656!2d55.24091577102599!3d25.138812984908697!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3e5f5df7b6c4c667%3A0x72ee7640e6decd2!2sPhantom%20Ppf!5e0!3m2!1sen!2sae!4v1776426966226!5m2!1sen!2sae',
    areaServed: ['Dubai', 'United Arab Emirates'],
  },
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
