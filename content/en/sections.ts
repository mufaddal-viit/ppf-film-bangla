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
    secondaryCta: { action: 'route', label: 'Our products', href: '/services' },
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
    heading: 'Our products',
    intro: 'Self-healing paint protection films, fitted by the Phantom team in Dubai.',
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
  'home-showcase': {
    key: 'showcase',
    heading: 'Engineered to preserve',
    slides: [
      {
        image: {
          src: '/images/showcase/1.jpg',
          alt: 'Black and red Chevrolet Corvette seen from above',
          width: 1920,
          height: 1080,
        },
        title: 'Protected, today and for years to come',
        body: 'Time changes everything — except what is protected.',
      },
      {
        image: {
          src: '/images/showcase/2.jpg',
          alt: 'Water beading on glossy black bodywork beside a headlight',
          width: 1920,
          height: 1080,
        },
        title: 'Phantom Apex 8.5 mil Gloss',
        body: 'Our thickest self-healing film: maximum protection with a deep, high-gloss finish.',
      },
      {
        image: {
          src: '/images/showcase/3.jpg',
          alt: 'Black saloon with dark tinted side windows',
          width: 1920,
          height: 1080,
        },
        title: 'Phantom Opal 7.5 mil Gloss',
        body: 'Self-healing gloss protection for everyday driving, at great value.',
      },
      {
        image: {
          src: '/images/showcase/4.jpg',
          alt: 'Rain on the windscreen and bonnet of a classic car',
          width: 1920,
          height: 1080,
        },
        title: 'Phantom Opal 7.5 mil Matte',
        body: 'A smooth satin-matte look that protects gloss and factory matte paint alike.',
      },
    ],
  },
  'home-trust': {
    key: 'trustStrip',
    heading: 'Built to withstand real-world abuse',
    intro:
      'Every time you drive, your car gets hit by stones, dirt, and harsh sun. Phantom PPF is a strong, clear layer that takes the hit, so your paint stays safe.',
    stats: [
      { label: 'Year maximum warranty', value: { fact: 'warrantyYearsMax' } },
      { label: 'Years of experience', value: { fact: 'yearsOfExperience' }, suffix: '+' },
      { label: 'Cars protected', value: { fact: 'jobsCompleted' }, suffix: '+' },
      { label: 'Google rating', value: { fact: 'rating' } },
    ],
  },
  'home-features': {
    key: 'climate',
    heading: 'Phantom paint protection film',
    layout: 'stack',
    intro:
      'With a balance of toughness and refinement, Phantom paint protection film preserves what makes your vehicle unique — today and for years to come.',
    points: [
      {
        icon: 'sparkles',
        title: 'Outstanding clarity',
        body: 'High transparency that preserves the original paint finish without distortion, enhancing gloss and maintaining the vehicle’s factory appearance.',
        proof: 'Factory finish, undistorted',
      },
      {
        icon: 'spray-can',
        title: 'Stain resistance',
        body: 'Protects against water spots, bug splatter, road grime, and light chemical stains for easier maintenance.',
        proof: 'Water spots · bugs · road grime',
      },
      {
        icon: 'shield-check',
        title: 'Self-healing surface',
        body: 'Minor scratches and swirl marks disappear with exposure to heat, keeping the surface smooth and clean.',
        proof: 'Swirls fade with heat',
      },
      {
        icon: 'badge-check',
        title: 'Reliable adhesion',
        body: 'Designed for consistent bonding with painted surfaces, ensuring stable performance and clean removal when required.',
        proof: 'Clean removal when required',
      },
    ],
  },
  'home-technology': {
    key: 'climate',
    heading: 'Advanced technology',
    layout: 'accordion',
    intro:
      'This is protection that works quietly in the background, supporting long-term finish preservation without constant upkeep.',
    points: [
      {
        icon: 'wind',
        title: 'Hydrophobic coating',
        body: 'A water-repelling top layer sheds water, dirt and grime, so the car cleans easier and spots less.',
        proof: 'Easier cleaning · Fewer water spots',
        image: {
          src: '/images/showcase/2.jpg',
          alt: 'Water beading on glossy black paint beside a headlight',
          width: 1920,
          height: 1080,
        },
      },
      {
        icon: 'shield-check',
        title: 'Adhesive technology',
        body: 'Engineered acrylic adhesive bonds evenly, leaves no residue and keeps the edges from lifting.',
        proof: 'No residue · No edge lifting',
        image: {
          src: '/images/about/ppf-installation-dubai.webp',
          alt: 'Clear paint protection film being fitted to a glossy car panel',
          width: 1200,
          height: 760,
        },
      },
      {
        icon: 'sun',
        title: 'Anti-yellowing',
        body: 'UV stabilizers and antioxidants stop the film yellowing, so it stays clear for its whole life.',
        proof: 'UV stabilized · Stays clear',
        image: {
          src: '/images/facility/1.jpg',
          alt: 'Black and red Chevrolet Corvette seen from above',
          width: 1600,
          height: 1067,
        },
      },
    ],
  },
  'home-promise': {
    key: 'facility',
    heading: 'Our promise',
    intro:
      'At Phantom, we are committed to delivering paint protection that preserves value, enhances appearance, and exceeds expectations. Every car we protect reflects our dedication to quality, precision, and the enduring protection of what matters most.',
    photos: [
      {
        src: '/images/facility/1.jpg',
        alt: 'Black and red Chevrolet Corvette seen from above',
        width: 1600,
        height: 1067,
      },
      {
        src: '/images/facility/2.jpg',
        alt: 'Red hypercar under the words Engineered to preserve',
        width: 1200,
        height: 800,
      },
      {
        src: '/images/facility/3.jpg',
        alt: 'SUV with paint protection film panel outlines traced over the bodywork',
        width: 1200,
        height: 800,
        // Stand-in: the same photo in black and white. Swap in a real before photo and set beforeEffect: 'none'.
        comparison: {
          before: {
            src: '/images/facility/3.jpg',
            alt: 'The same SUV before protection, in black and white',
            width: 1200,
            height: 800,
          },
          beforeEffect: 'grayscale',
          beforeLabel: 'Before',
          afterLabel: 'After',
          handleLabel: 'Drag to compare before and after',
        },
      },
    ],
    stats: [],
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
