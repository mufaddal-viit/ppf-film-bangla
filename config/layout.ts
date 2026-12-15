import type { LayoutConfig } from '../src/lib/config/schema';

/** Site-wide chrome rendered on every page. */
export const layout = {
  topBar: { enabled: true },
  header: { enabled: true, showQuoteButton: true },
  footer: { enabled: true },
  // Bottom call/WhatsApp bar on phones: off. The top bar already has call, and the WhatsApp button stays.
  // No 'map' action: the site publishes no location.
  floatingActions: { enabled: false, actions: ['call', 'whatsapp'] },
  whatsappButton: { enabled: true },
} satisfies LayoutConfig;
