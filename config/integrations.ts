import type { IntegrationsConfig } from '../src/lib/config/schema';

/**
 * Third-party IDs that are safe to be public. Secrets belong in env variables.
 */
export const integrations = {
  gtm: { enabled: false, containerId: 'GTM-XXXXXXX' },
  // Same number as config/site.ts contact.whatsapp.
  whatsapp: { enabled: true, number: '+971523656678' },
} satisfies IntegrationsConfig;
