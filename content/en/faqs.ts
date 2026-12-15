import type { LocaleContentInput } from '../../src/lib/content/schema';

/**
 * General FAQs (shown in FAQ sections and as FAQPage JSON-LD). Entries with a serviceSlug appear on that service page.
 * Answers open with a direct, self-contained sentence so search engines and AI assistants can quote them.
 */
export const faqs: LocaleContentInput['faqs'] = [
  {
    id: 'what-is-ppf',
    question: 'What is paint protection film (PPF)?',
    answer:
      'Paint protection film is a clear or matte layer of thermoplastic polyurethane (TPU) applied over a car’s paint. It absorbs stone chips, light scratches, bird droppings, insect marks and UV fading, so the paint underneath stays as it left the factory. Quality films are self-healing and can be removed cleanly later.',
  },
  {
    id: 'how-long-does-ppf-last',
    question: 'How long does paint protection film last?',
    answer:
      'A quality, professionally installed paint protection film lasts between 5 and 12 years, depending on the film and how the car is looked after. Our films carry written warranties of 5 to 12 years, depending on the film.',
  },
  {
    id: 'is-ppf-worth-it',
    question: 'Is paint protection film worth it?',
    answer:
      'Yes, for most new and well-kept cars. PPF costs far less than repainting a bumper or bonnet, keeps the original factory paint that buyers value, and makes the car easier to keep clean, which helps resale value as well as everyday looks.',
  },
  {
    id: 'ppf-vs-ceramic-coating',
    question: 'What is the difference between PPF and ceramic coating?',
    answer:
      'PPF is a physical film that absorbs impacts and scratches; ceramic coating is a thin liquid layer that adds gloss and repels water and dirt but does not stop stone chips. Many owners combine them: film on the paint for protection and a ceramic coating on top for easy cleaning.',
  },
  {
    id: 'how-long-does-installation-take',
    question: 'How long does a PPF installation take?',
    answer:
      'A front-end installation usually takes one day and a full-body installation two to four days, including washing, decontamination, any paint correction and curing time. We give you an exact time when we inspect the car.',
  },
  {
    id: 'does-ppf-damage-paint',
    question: 'Does paint protection film damage the paint?',
    answer:
      'No. On original, healthy paint a quality film removes cleanly with heat and leaves no residue. Resprayed or poorly repaired panels are checked first, because weak paint can lift with any adhesive product.',
  },
  {
    id: 'matte-ppf-on-gloss-paint',
    question: 'Can I change my car from gloss to matte with PPF?',
    answer:
      'Yes. Matte or satin paint protection film gives gloss paint a smooth satin-matte look while protecting it at the same time. The change is fully reversible: remove the film and the original gloss paint is underneath.',
  },
  {
    id: 'washing-after-ppf',
    question: 'When can I wash my car after PPF installation?',
    answer:
      'Wait about seven days before the first wash so the adhesive can fully cure. After that, hand wash with a pH-neutral shampoo, avoid aiming a pressure washer at the film edges, and skip abrasive polishes or wax that contains solvents.',
  },
  {
    id: 'check-warranty-online',
    question: 'How do I check my PPF warranty?',
    answer:
      'Every paint protection film installation comes with a warranty card. Enter its number on our warranty page, or scan the QR code on the card, to see the product, vehicle and coverage dates at any time.',
  },
];
