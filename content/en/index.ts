import type { LocaleContentInput } from '../../src/lib/content/schema';
import { faqs } from './faqs';
import { sections } from './sections';
import { products } from './products';

/**
 * Site-wide copy and the search snippet of every page. A page title is shown as
 * "{seo.title} | Phantom PPF" (config/seo.ts); tests/unit/seo.test.ts checks the lengths.
 */
export const content: LocaleContentInput = {
  common: {
    tagline: 'Complete Car Protection, Styling & Maintenance',
    footerText: 'Professional vehicle protection, styling, restoration and maintenance services.',
    businessDescription:
      'Phantom PPF is a car protection and care studio offering self-healing paint protection film (PPF), ceramic coating, window tinting, car painting, detailing and oil change, with warranties of up to 12 years.',
    whatsappMessage: 'Hello Phantom PPF, I would like a quote for my car.',
  },
  pages: {
    home: {
      title: 'Home',
      seo: {
        title: 'Paint Protection Film, Ceramic Coating & Tint',
        description:
          'Phantom PPF: self-healing paint protection film, ceramic coating, window tinting, painting and detailing. 7+ years, 1000+ clients, 4.9 on Google.',
        keywords: [
          'paint protection film',
          'PPF installation',
          'self-healing PPF',
          'ceramic coating',
          'window tinting',
          'car detailing',
          'Phantom PPF',
        ],
      },
    },
    services: {
      title: 'Our products',
      intro: 'Protection for your paint and glass, fitted by the Phantom team.',
      seo: {
        title: 'Paint Protection Film Products',
        description:
          'Car protection from Phantom PPF: gloss and matte paint protection film, window film and ceramic protection, fitted by our own team. Free quotes on WhatsApp.',
        keywords: ['paint protection film', 'gloss PPF', 'matte PPF', 'window film', 'PPF installation'],
      },
    },
    gallery: {
      title: 'Our work',
      intro: 'Cars protected and finished by the Phantom team.',
      seo: {
        title: 'Our Work: Car Protection Projects',
        description:
          'Cars protected and finished by Phantom PPF: paint protection film, ceramic coating, window tinting and detailing projects from our installation studio.',
      },
    },
    prices: {
      title: 'Prices',
      intro: 'Prices depend on the car, its size and the film you choose. Ask us for a free quote.',
      seo: {
        title: 'Paint Protection Film Prices',
        description:
          'Prices for paint protection film, ceramic coating and window tinting at Phantom PPF depend on your car. Ask for a free quote on WhatsApp or by phone.',
      },
    },
    about: {
      title: 'Why choose us',
      intro:
        'More than seven years of precision paint protection film installation, more than a thousand cars protected and warranties of up to 12 years.',
      seo: {
        title: 'Why Choose Us: Expert PPF Installation',
        description:
          'Why drivers choose Phantom PPF: 7+ years of experience, 1000+ cars protected, self-healing gloss and matte PPF, invisible edges and up to 12 years of warranty.',
        keywords: [
          'paint protection film installer',
          'PPF installation',
          'self-healing PPF',
          'matte PPF',
          'full body PPF',
          'clear bra',
          'PPF warranty',
          'ceramic coating over PPF',
        ],
      },
    },
    contact: {
      title: 'Contact us',
      intro: 'Open every day, 9 AM to 9 PM. Call, WhatsApp, email or send us a message.',
      seo: {
        title: 'Contact Us: Free PPF and Car Protection Quote',
        description:
          'Call or WhatsApp +971 52 365 6678 or email ahadbk@gmail.com for a free quote on paint protection film, ceramic coating or tinting. Open daily, 9 AM to 9 PM.',
        keywords: ['Phantom PPF contact', 'PPF quote', 'paint protection film quote'],
      },
    },
    blog: {
      title: 'Blog',
      intro: 'Plain guides on paint protection film, ceramic coating, window tinting and looking after your car.',
      seo: {
        title: 'Car Protection Guides and Tips',
        description:
          'Plain guides on paint protection film, ceramic coating, window tinting and car care in hot, sunny climates, written by the Phantom PPF installation team.',
        keywords: ['PPF guide', 'ceramic coating guide', 'car care tips', 'window tinting guide'],
      },
    },
    privacyPolicy: {
      title: 'Privacy policy',
      seo: {
        title: 'Privacy Policy',
        description:
          'How Phantom PPF collects, uses and protects the personal data you share through this website, in line with UAE federal data protection law.',
      },
    },
    terms: {
      title: 'Terms and conditions',
      seo: {
        title: 'Terms and Conditions',
        description:
          'The terms that apply when you use the Phantom PPF website, ask for a quote or book a paint protection film or car care service with us.',
      },
    },
    notFound: {
      title: 'Page not found',
      intro: 'The page you are looking for does not exist or has moved.',
      seo: { title: 'Page not found', description: 'The page you are looking for does not exist.' },
    },
  },
  services: products,
  packages: [],
  faqs,
  testimonials: [],
  portfolio: [],
  sections,
};
