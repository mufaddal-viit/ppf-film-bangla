import type { LocaleContentInput } from '../../src/lib/content/schema';

/**
 * Website text for each product in config/products.ts: one entry per product, same `slug` as the
 * product's `id`. Retired products (onSale: false) may keep their entry.
 * Specifications are from the manufacturer's performance parameter tables.
 *
 * - highlights: a line written as "Label: value" is shown as a specification; any other line is
 *   shown as a feature sentence.
 * - Tokens in curly braces are filled from config: {businessName} {warrantyYears} {city}
 * - seo.title is followed by " | Phantom PPF": keep it under about 45 characters.
 */

/** What every Phantom film offers. */
const FEATURES = [
  'Self-healing top coat: light scratches and swirl marks disappear with heat',
  'Impact defense against sand, stone chips and gravel',
  'UV protection and anti-yellowing technology',
  'Chemical resistance to acid, alkali, oil and water',
];

/** Results that are the same on every film. */
const SHARED_SPECS = [
  'Top coat thickness: 7 ± 1 µm',
  'Scratch repair: below 45 °C',
  'Anti-yellowing: B value < 5',
  'Hold adhesion: ≥ 1500 gf',
  'Tear resistance: > 100 N',
  'Puncture resistance: > 15 N',
  'Gravel chip test: pass',
  'Xenon lamp ageing test: no change',
  'Acid, alkali and oil resistance: no change',
  'Heat and hydrolysis resistance: no change',
];

export const products: LocaleContentInput['services'] = [
  {
    slug: 'apex-gloss-ppf',
    name: 'Phantom Apex 8.5 mil PPF',
    badge: 'Flagship',
    shortDescription: 'Our thickest gloss film: maximum protection and a high-gloss finish, with a 12 year warranty.',
    answer:
      'Phantom Apex 8.5 mil is a high-grade thermoplastic polyurethane (TPU) paint protection film that shields your paint from sand, stone chips, UV rays and scratches, heals itself with heat, and carries a {warrantyYears} warranty.',
    body: [
      'Apex is our premium gloss film, built for the heat, sun and sand of the UAE. Its 175 µm TPU layer is the thickest in our range, for the strongest defense against stone chips and gravel on the highway.',
      'The high-gloss top coat (over 95 GU) protects while magnifying the original colour of your paint, and its hydrophobic surface makes water bead and roll off, so the car stays cleaner for longer.',
    ],
    highlights: [
      'Overall thickness: 8.25 mil',
      'TPU thickness: 175 ± 2 µm',
      'Gloss: > 95 GU',
      'Water drop angle: > 90°',
      'Tensile strength: > 25 MPa',
      'Coating elongation: ≥ 200%',
      'Film elongation: ≥ 300%',
      ...SHARED_SPECS,
      ...FEATURES,
      'Hydrophobic surface for easier cleaning',
      'Protects while magnifying the original paint colour',
    ],
    imageAlt: 'Water beading on glossy black paint beside a headlight, protected with gloss paint protection film',
    seo: {
      title: 'Apex 8.5 mil Gloss PPF in Dubai',
      description:
        'Phantom Apex 8.5 mil gloss PPF: thick self-healing TPU, over 95 GU gloss and anti-yellowing, fitted in Dubai with a 12 year warranty.',
      keywords: ['apex ppf dubai', '8.5 mil ppf', 'gloss paint protection film', 'self healing ppf dubai'],
    },
  },
  {
    slug: 'opal-gloss-ppf',
    name: 'Phantom Opal 7.5 mil PPF',
    badge: 'Gloss',
    shortDescription: 'Reliable gloss protection at great value, with a 5 year warranty.',
    answer:
      'Phantom Opal 7.5 mil is a TPU paint protection film with a self-healing, high-gloss top coat that guards your paint against sand, stone chips, UV rays and scratches, and carries a {warrantyYears} warranty.',
    body: [
      'Opal gives you the same self-healing top coat, gloss and resistance results as our flagship film on a 150 µm TPU layer, for strong everyday protection at a lower price.',
      'Its high-gloss finish (over 95 GU) keeps the paint looking deep and fresh, and its hydrophobic surface makes washing easier.',
    ],
    highlights: [
      'Overall thickness: 7.25 mil',
      'TPU thickness: 150 ± 2 µm',
      'Gloss: > 95 GU',
      'Water drop angle: > 90°',
      'Tensile strength: > 20 MPa',
      'Coating elongation: > 200%',
      'Film elongation: ≥ 300%',
      ...SHARED_SPECS,
      ...FEATURES,
      'Hydrophobic surface for easier cleaning',
    ],
    imageAlt: 'Black saloon with a deep gloss finish and dark tinted side windows',
    seo: {
      title: 'Opal 7.5 mil Gloss PPF in Dubai',
      description:
        'Phantom Opal 7.5 mil gloss PPF: self-healing TPU film with over 95 GU gloss and anti-yellowing, fitted in Dubai with a 5 year warranty.',
      keywords: ['opal ppf dubai', '7.5 mil ppf', 'gloss ppf dubai', 'paint protection film price dubai'],
    },
  },
  {
    slug: 'opal-matte-ppf',
    name: 'Phantom Opal 7.5 mil Matte PPF',
    badge: 'Matte',
    shortDescription: 'Turns gloss paint into a smooth satin-matte look while protecting it, with a 5 year warranty.',
    answer:
      'Phantom Opal 7.5 mil Matte is a TPU paint protection film that gives your paint a smooth matte finish while shielding it from sand, stone chips, UV rays and scratches, and carries a {warrantyYears} warranty.',
    body: [
      'Opal Matte changes the look of gloss paint to a soft, low-sheen matte finish (under 20 GU) and protects factory matte paint without making it shiny.',
      'It has the same self-healing top coat and resistance results as our gloss films, on a 150 µm TPU layer.',
    ],
    highlights: [
      'Overall thickness: 7.4 mil',
      'TPU thickness: 150 ± 2 µm',
      'Gloss: < 20 GU (matte)',
      'Tensile strength: > 20 MPa',
      'Coating elongation: > 200%',
      'Film elongation: ≥ 300%',
      ...SHARED_SPECS,
      ...FEATURES,
      'Protects factory matte paint as well as gloss',
    ],
    imageAlt: 'Rain on the windscreen and bonnet of a classic car',
    seo: {
      title: 'Opal 7.5 mil Matte PPF in Dubai',
      description:
        'Phantom Opal 7.5 mil matte PPF: a satin-matte look with self-healing TPU protection, fitted in Dubai with a 5 year warranty.',
      keywords: ['matte ppf dubai', 'matte paint protection film', 'satin ppf dubai', 'opal matte ppf'],
    },
  },
  {
    slug: 'tpu-lifetime-protection-pcu',
    name: 'Phantom TPU Lifetime Protection and PCU',
    badge: 'Coming soon',
    shortDescription: 'Our next-generation TPU protection is on its way. Full details coming soon.',
    answer:
      'Phantom TPU Lifetime Protection and PCU is a new protection line from Phantom PPF, launching soon in Dubai. Full specifications and warranty details will be announced shortly.',
    body: [
      'We are excited to bring you something new. Phantom TPU Lifetime Protection and PCU is the next step in our range, built for drivers who want lasting protection in the UAE climate.',
      'Specifications, finishes and warranty details are coming soon. Message us on WhatsApp to be the first to know when it launches.',
    ],
    highlights: [],
    imageAlt: 'SUV with paint protection film panel outlines traced over the bodywork',
    seo: {
      title: 'TPU Lifetime Protection: Coming Soon',
      description:
        'Phantom TPU Lifetime Protection and PCU is launching soon in Dubai. Full details are on the way: contact us to be the first to know.',
      keywords: ['phantom tpu', 'lifetime ppf dubai', 'tpu protection dubai', 'new ppf dubai'],
    },
  },
];
