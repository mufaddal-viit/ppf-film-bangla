import type { LayoutConfig } from '../src/lib/config/schema';

/** Site-wide chrome rendered on every page. */
export const layout = {
  topBar: { enabled: true },
  header: { enabled: true, showQuoteButton: true },
  footer: { enabled: true },
  // Bottom call/directions bar on phones: off. The top bar already has call, and the WhatsApp button stays.
  floatingActions: { enabled: false, actions: ['call', 'map'] },
  whatsappButton: { enabled: true },
} satisfies LayoutConfig;
