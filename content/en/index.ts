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
    footerText: 'Professional vehicle protection, styling, restoration and maintenance services in the UAE.',
    businessDescription:
      'Phantom PPF is a founder-led car protection and care studio in Al Quoz, Dubai, offering paint protection film (PPF), ceramic coating, window tinting, car painting, detailing and oil change, with warranties of up to 12 years.',
    whatsappMessage: 'Hello Phantom PPF, I would like a quote for my car.',
    addressLines: ['Al Quoz Industrial Area 2', 'Dubai, United Arab Emirates'],
    areaServed: 'Dubai and all of the UAE',
  },
  pages: {
    home: {
      title: 'Home',
      seo: {
        title: 'PPF, Ceramic Coating & Window Tinting Dubai',
        description:
          'Phantom PPF in Al Quoz, Dubai: paint protection film, ceramic coating, window tinting, painting and detailing. 7+ years, 1000+ clients, 4.9 on Google.',
        keywords: [
          'paint protection film Dubai',
          'PPF Dubai',
          'ceramic coating Dubai',
          'window tinting Dubai',
          'car detailing Dubai',
          'car protection UAE',
          'Phantom PPF',
        ],
      },
    },
    services: {
      title: 'Our services',
      intro: 'Protection for your paint and glass, fitted by the Phantom team in Al Quoz, Dubai.',
      seo: {
        title: 'Car Protection Services in Dubai',
        description:
          'Car protection services from Phantom PPF in Dubai: paint protection film, window film and ceramic protection, fitted by our own team. Free quotes on WhatsApp.',
        keywords: ['car protection Dubai', 'paint protection film Dubai', 'window film Dubai', 'PPF installation UAE'],
      },
    },
    gallery: {
      title: 'Our work',
      intro: 'Cars protected and finished by the Phantom team in Dubai.',
      seo: {
        title: 'Our Work: Car Protection Projects in Dubai',
        description:
          'Cars protected and finished by Phantom PPF in Dubai: paint protection film, ceramic coating, window tinting and detailing projects from our Al Quoz studio.',
      },
    },
    prices: {
      title: 'Prices',
      intro: 'Prices depend on the car, its size and the film you choose. Ask us for a free quote.',
      seo: {
        title: 'Car Protection Prices in Dubai',
        description:
          'Prices for paint protection film, ceramic coating and window tinting at Phantom PPF in Dubai depend on your car. Ask for a free quote on WhatsApp or by phone.',
      },
    },
    about: {
      title: 'About Phantom PPF',
      intro: 'Founder-led car protection, styling and maintenance in Al Quoz, Dubai.',
      seo: {
        title: 'About Us: Car Protection Experts in Dubai',
        description:
          'Founder-led car protection and care studio in Al Quoz, Dubai. Meet Mahid and the team behind 1000+ protected cars and more than 7 years of precision work.',
        keywords: ['Phantom PPF', 'PPF installer Dubai', 'car protection studio Dubai', 'Al Quoz car care'],
      },
    },
    contact: {
      title: 'Contact us',
      intro: 'Open every day, 9 AM to 9 PM. Call, WhatsApp, email or send us a message.',
      seo: {
        title: 'Contact Us: Car Protection in Al Quoz, Dubai',
        description:
          'Call or WhatsApp +971 52 365 6678, email ahadbk@gmail.com or visit us in Al Quoz Industrial Area 2, Dubai. Open every day from 9 AM to 9 PM.',
        keywords: ['Phantom PPF contact', 'PPF shop Al Quoz', 'car protection Dubai phone'],
      },
    },
    blog: {
      title: 'Blog',
      intro: 'Plain guides on paint protection film, ceramic coating, window tinting and looking after your car.',
      seo: {
        title: 'Car Protection Guides and Tips',
        description:
          'Plain guides on paint protection film, ceramic coating, window tinting and car care in the UAE climate, written by the Phantom PPF team in Dubai.',
        keywords: ['PPF guide', 'ceramic coating guide', 'car care UAE', 'window tinting UAE'],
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
          'The terms that apply when you use the Phantom PPF website, ask for a quote or book a car protection service with us in Dubai, United Arab Emirates.',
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
