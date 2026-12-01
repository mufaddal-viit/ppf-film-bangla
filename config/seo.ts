import type { SeoConfig } from '../src/lib/config/schema';

export const seo = {
  titleTemplate: '%s | Phantom PPF',
  // Shared-link preview (Open Graph, X, WhatsApp). Regenerate with `pnpm assets:brand`.
  defaultOgImage: { src: '/og/phantom-ppf-dubai.jpg', width: 1200, height: 630 },
  // Paste the codes once the domain is verified (HTML tag method); they render as meta tags.
  verification: {
    google: undefined,
    bing: undefined,
  },
  aiCrawlers: {
    policy: 'allow',
    userAgents: [
      'GPTBot',
      'OAI-SearchBot',
      'ChatGPT-User',
      'ClaudeBot',
      'Claude-User',
      'Claude-SearchBot',
      'PerplexityBot',
      'Google-Extended',
      'Applebot-Extended',
      'CCBot',
    ],
  },
} satisfies SeoConfig;
