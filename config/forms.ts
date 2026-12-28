import type { FormsConfig } from '../src/lib/config/schema';

/**
 * What the server accepts from each lead form. StepLeadForm asks for name and phone; a product page
 * adds its product (`service`) by itself.
 */
export const forms = {
  privacyPolicyVersion: '2026-12-01',
  variants: {
    /** Product pages. */
    quote: {
      fields: [
        { name: 'name', required: true },
        { name: 'phone', required: true },
        { name: 'service', required: true },
      ],
    },
    /** Contact section. */
    callback: {
      fields: [
        { name: 'name', required: true },
        { name: 'phone', required: true },
      ],
    },
  },
} satisfies FormsConfig;
