import type { FormsConfig } from '../src/lib/config/schema';

/** Fields shown per lead form variant, in display order. Labels come from messages.json "form.fields". */
export const forms = {
  privacyPolicyVersion: '2026-12-01',
  variants: {
    quote: {
      fields: [
        { name: 'name', required: true },
        { name: 'phone', required: true },
        { name: 'email', required: false },
        { name: 'service', required: true },
        { name: 'vehicleMake', required: true },
        { name: 'vehicleModel', required: true },
        { name: 'vehicleYear', required: false },
        { name: 'message', required: false },
      ],
    },
    contact: {
      fields: [
        { name: 'name', required: true },
        { name: 'phone', required: true },
        { name: 'email', required: false },
        { name: 'message', required: true },
      ],
    },
    /** Shown one question at a time by StepLeadForm, which has exactly these two steps. */
    callback: {
      consentCheckbox: false,
      fields: [
        { name: 'name', required: true },
        { name: 'phone', required: true },
      ],
    },
  },
} satisfies FormsConfig;
