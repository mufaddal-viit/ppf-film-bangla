import type { LocaleContentInput } from '../../src/lib/content/schema';

/**
 * Section copy, keyed by the contentRef used in config/pages.ts. The why-* entries make up the
 * "Why choose us" page (/why-choose-us). By the client's request (2026-12-15) no copy names a
 * founder, an address or a city: keep it that way.
 */
export const sections: LocaleContentInput['sections'] = {
  'home-hero': {
    key: 'hero',
    eyebrow: 'Paint Protection Film & Car Care',
    wordmark: 'PHANTOM',
    heading: 'Complete Car Protection, Styling & Maintenance',
    headingHighlight: 'Car Protection',
    subheading:
      'Paint protection film, ceramic coating, window tinting, painting, detailing and oil change, all under one roof.',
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
        phoneSrc: '/images/hero/car-blue-phone.webp',
        alt: 'White sports coupe protected with clear paint protection film, side view',
        width: 2049,
        height: 606,
      },
    },
    serviceChips: [],
  },
  'home-services': {
    key: 'servicesGrid',
    heading: 'Our products',
    intro: 'Self-healing paint protection films, fitted by the Phantom team.',
    serviceSlugs: [],
  },
  'why-intro': {
    key: 'story',
    eyebrow: 'Why choose Phantom PPF',
    heading: 'More Than PPF. Complete Care for Your Car.',
    body: [
      'Phantom PPF is a car protection and care studio. We install self-healing paint protection film (PPF), apply ceramic coating, fit window tint and handle paint correction, detailing, painting and routine maintenance, all under one roof.',
      'With more than seven years of hands-on installation experience and over a thousand cars protected, we know how film behaves on every kind of paint, panel and edge. That experience is what turns a good film into a finish you cannot see.',
      'Whether you want to protect a brand-new car, refresh an older one, change its look with a matte finish or keep the cabin cool, we recommend the protection that suits the car, the way you drive and your budget.',
    ],
    image: {
      src: '/images/about/ppf-installation.webp',
      alt: 'Installer fitting clear paint protection film to a glossy car panel',
      width: 1200,
      height: 760,
    },
    caption: 'Precision installation and care, from inspection to handover.',
    imageSide: 'start',
  },
  'why-numbers': {
    key: 'trustStrip',
    heading: 'Experience you can measure',
    intro:
      'Years of daily installation work, a long list of protected cars and warranties backed in writing: the numbers behind every car we hand back.',
    stats: [
      { label: 'Years of experience', value: { fact: 'yearsOfExperience' }, suffix: '+' },
      { label: 'Cars protected', value: { fact: 'jobsCompleted' }, suffix: '+' },
      { label: 'Year maximum warranty', value: { fact: 'warrantyYearsMax' } },
      { label: 'Google rating', value: { fact: 'rating' } },
    ],
  },
  'why-reasons': {
    key: 'whyChooseUs',
    heading: 'Precision You Can See. Protection You Can Trust.',
    intro: 'Six reasons drivers trust us with new cars, daily drivers and prized collections.',
    points: [
      {
        icon: 'sparkles',
        title: 'Complete Automotive Care',
        body: 'Paint protection film, ceramic coating, window tinting, paint correction, detailing and maintenance from one professional team, so every job is planned together.',
      },
      {
        icon: 'badge-check',
        title: 'Precision Installation',
        body: 'Careful decontamination, accurate film alignment and detailed finishing on every panel, in a clean, controlled installation bay.',
      },
      {
        icon: 'shield',
        title: 'Invisible Edge Finishing',
        body: 'Edges are wrapped wherever the panel allows and trimmed by hand where it does not, for clean, discreet lines that do not lift or collect dirt.',
      },
      {
        icon: 'star',
        title: 'Premium Materials',
        body: 'Self-healing TPU films with anti-yellowing top coats, genuine STEK USA options, professional coatings, paints and maintenance products.',
      },
      {
        icon: 'road',
        title: 'Vehicle-Specific Solutions',
        body: 'Recommendations tailored to the car, its paint condition, how you drive it and your budget, never a one-size-fits-all package.',
      },
      {
        icon: 'shield-check',
        title: 'Written Warranty',
        body: 'Every paint protection film installation comes with a warranty card of up to 12 years that you can check online at any time with its number or QR code.',
      },
    ],
  },
  'why-process': {
    key: 'process',
    heading: 'How we work',
    intro: 'The same careful process on every car, whether it is a single panel or a full-body wrap.',
    steps: [
      {
        title: 'Inspection and advice',
        body: 'We look over the paint under bright light, note chips, swirls and previous repairs, and talk through the coverage, finish and budget that suit your car.',
      },
      {
        title: 'Wash and decontamination',
        body: 'A full hand wash, iron and tar removal and a clay treatment leave the paint completely clean, so nothing is trapped under the film.',
      },
      {
        title: 'Paint correction',
        body: 'Where needed, machine polishing removes swirls and light scratches first. The film then locks in a finish that is better than before.',
      },
      {
        title: 'Precision installation',
        body: 'Film is cut to the exact pattern of your model, laid with slip solution, squeegeed out and wrapped around edges for a seamless look.',
      },
      {
        title: 'Curing and quality check',
        body: 'The car rests indoors while the adhesive sets. We then inspect every panel and edge under light before it is ready to go.',
      },
      {
        title: 'Handover and aftercare',
        body: 'You receive your warranty card and simple care advice: when to first wash the car, what to avoid and how to keep the film looking new.',
      },
    ],
  },
  'why-ppf': {
    key: 'whyChooseUs',
    heading: 'Types of paint protection film we install',
    intro:
      'Clear or matte, a few panels or the whole car: choose the film and coverage that match how you use your car.',
    points: [
      {
        icon: 'sparkles',
        title: 'Gloss PPF',
        body: 'Crystal-clear, self-healing film that keeps the factory shine and adds depth. Our Apex 8.5 mil and Opal 7.5 mil gloss films suit any paint colour.',
      },
      {
        icon: 'palette',
        title: 'Matte and satin PPF',
        body: 'Turns gloss paint into a smooth satin-matte finish, or protects factory matte paint without changing its look. Fully reversible.',
      },
      {
        icon: 'shield-check',
        title: 'Full-body protection',
        body: 'Every painted panel covered for the most complete protection against stone chips, scratches, bird droppings and fading.',
      },
      {
        icon: 'road',
        title: 'Front-end and high-impact areas',
        body: 'Bumper, bonnet, wings and mirrors: the areas that take most stone chips on the highway, at a lower cost than a full wrap.',
      },
      {
        icon: 'shield',
        title: 'Partial and custom kits',
        body: 'Door edges, door cups, sills, the boot loading edge, headlights and interior piano-black trim, protected where daily wear happens.',
      },
      {
        icon: 'sun',
        title: 'Ceramic coating over PPF',
        body: 'A ceramic top layer on the film adds strong water repelling and makes washing faster, for protection that also stays cleaner.',
      },
    ],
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
          src: '/images/about/ppf-installation.webp',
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
  'why-faq': {
    key: 'faq',
    heading: 'Questions about paint protection film',
    intro: 'Straight answers to what drivers ask us most before protecting their car.',
    faqIds: [],
  },
  'home-contact': {
    key: 'contactCta',
    heading: 'Get a free quote',
    intro: "Let's get your car protected. Leave your number and we'll call or WhatsApp you.",
    formVariant: 'callback',
    showMap: false,
  },
  'contact-form': {
    key: 'contactCta',
    heading: 'Send us a message',
    intro: 'Call, WhatsApp, email or use the form below.',
    formVariant: 'callback',
    showMap: false,
  },
};
