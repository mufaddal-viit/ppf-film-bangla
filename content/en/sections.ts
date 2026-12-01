import type { LocaleContentInput } from '../../src/lib/content/schema';

/**
 * Section copy, keyed by the contentRef used in config/pages.ts. The about, founder and
 * why-choose-us text is the client's approved copy (2026-12-01); keep it word for word.
 */
export const sections: LocaleContentInput['sections'] = {
  'home-hero': {
    key: 'hero',
    eyebrow: 'PPF & Auto Care · Dubai',
    wordmark: 'PHANTOM',
    heading: 'Complete Car Protection, Styling & Maintenance',
    headingHighlight: 'Car Protection',
    subheading:
      'Paint protection film, ceramic coating, window tinting, painting, detailing and oil change, all under one roof in Al Quoz, Dubai.',
    stats: [
      { icon: 'clock', value: '{yearsOfExperience}+', label: 'Years of experience' },
      { icon: 'badge-check', value: '{jobsCompleted}+', label: 'Satisfied clients' },
      { icon: 'star', value: '{ratingValue}', label: 'Google rating' },
      { icon: 'shield-check', value: '{warrantyYearsMaxNumber} yr', label: 'Warranty up to' },
    ],
    primaryCta: { action: 'whatsapp', label: 'Get a free quote' },
    secondaryCta: { action: 'route', label: 'Our services', href: '/services' },
    media: {
      type: 'image',
      image: {
        src: '/images/hero/car-blue.webp',
        alt: 'White sports coupe protected with clear paint protection film, side view',
        width: 2049,
        height: 606,
      },
    },
    serviceChips: [],
  },
  'home-about': {
    key: 'story',
    eyebrow: 'Complete automotive care',
    heading: 'More Than PPF. Complete Care for Your Car.',
    body: [
      'Phantom PPF & Auto Care provides professional vehicle protection, styling, restoration and maintenance services in the UAE.',
      'Whether you want to protect a brand-new vehicle, transform its appearance, restore damaged paint, improve cabin comfort or complete routine maintenance, Phantom provides tailored automotive solutions under one roof.',
    ],
    image: {
      src: '/images/about/ppf-installation-dubai.webp',
      alt: 'Close-up of clear paint protection film being fitted to a glossy car panel',
      width: 1200,
      height: 760,
    },
    caption: 'Founder-led. Precision detailing and care from inspection to handover.',
    imageSide: 'start',
  },
  'home-services': {
    key: 'servicesGrid',
    heading: 'Our services',
    intro: 'Protection for your paint and glass, fitted by the Phantom team in Dubai.',
    serviceSlugs: [],
  },
  'home-why': {
    key: 'whyChooseUs',
    heading: 'Precision You Can See. Protection You Can Trust.',
    points: [
      {
        icon: 'sparkles',
        title: 'Complete Automotive Care',
        body: 'Protection, styling, restoration and maintenance services from one professional team.',
      },
      {
        icon: 'badge-check',
        title: 'Precision Installation',
        body: 'Careful surface preparation, accurate application and detailed finishing.',
      },
      {
        icon: 'shield',
        title: 'Invisible Edge Finishing',
        body: 'PPF installations designed for clean, discreet and professional edges.',
      },
      {
        icon: 'star',
        title: 'Premium Materials',
        body: 'Quality automotive films, genuine STEK USA options, coatings, paints and maintenance products.',
      },
      {
        icon: 'road',
        title: 'Vehicle-Specific Solutions',
        body: 'Recommendations tailored to the vehicle, usage, condition and customer budget.',
      },
      {
        icon: 'shield-check',
        title: 'Personally Supervised Projects',
        body: 'Projects are monitored by the founder and experienced workshop specialists.',
      },
    ],
  },
  'home-founder': {
    key: 'story',
    eyebrow: 'Founder and CEO',
    heading: 'Meet Mahid',
    body: [
      'With over a decade of experience in prestigious UAE automotive workshops, Mahid founded Phantom PPF with one clear mission: to elevate vehicle protection into an art form.',
      'Trusted by high-profile clients and known for his obsession with invisible edges, Mahid personally oversees every project that enters the Phantom studio.',
      'His approach combines technical expertise, premium materials and uncompromising attention to detail to ensure every vehicle receives exceptional care.',
    ],
    signature: 'Mahid - Founder, Phantom PPF',
    image: {
      src: '/images/about/mahid-founder-phantom-ppf.webp',
      alt: 'Mahid, founder and CEO of Phantom PPF',
      width: 760,
      height: 980,
    },
    imageSide: 'end',
  },
  'home-contact': {
    key: 'contactCta',
    heading: 'Get a free quote',
    intro:
      'Tell us about your car and we will get back to you by phone or WhatsApp. Open every day, 9 AM to 9 PM, in Al Quoz, Dubai.',
    formVariant: 'contact',
    showMap: true,
  },
  'contact-form': {
    key: 'contactCta',
    heading: 'Send us a message',
    intro: 'Call, WhatsApp, email or use the form below.',
    formVariant: 'contact',
    showMap: true,
  },
};
