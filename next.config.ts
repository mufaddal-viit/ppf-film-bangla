import createMDX from '@next/mdx';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { siteConfig } from './src/lib/config';
import { parseEnv } from './src/lib/env.schema';
import { securityHeaders } from './src/lib/security/headers';

// Fail `next dev` and `next build` early on missing or invalid environment variables.
const env = parseEnv(process.env);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Set only by scripts/preview.mts (`pnpm preview`); every other build type-checks.
  typescript: { ignoreBuildErrors: process.env.PREVIEW_BUILD === '1' },
  // Dev only: let phones and other devices on the local network load dev assets and HMR
  // (e.g. http://192.168.x.x:3000). Has no effect on `next build` / production.
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*', '*.local'],
  // The dev-only "N" badge sat on the mobile menu's buttons when testing on a phone. Errors still show.
  devIndicators: false,
  experimental: {
    serverActions: {
      // Vehicle photos (max 2.5 MB, shrunk in the browser first) plus the multipart overhead.
      bodySizeLimit: '3mb',
    },
  },
  // The About page became "Why choose us": keep old links and search results working.
  async redirects() {
    return [
      { source: '/about', destination: '/why-choose-us', permanent: true },
      {
        source: `/:locale(${siteConfig.locale.locales.join('|')})/about`,
        destination: '/:locale/why-choose-us',
        permanent: true,
      },
    ];
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    // Default list minus 3840: the widest layout is 1440px, so 2x needs at most ~2880 and 2560 is plenty.
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 2560],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders({
          isDev: env.NODE_ENV === 'development',
          https: env.NEXT_PUBLIC_SITE_URL.startsWith('https://'),
        }),
      },
    ];
  },
};

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
const withMDX = createMDX();

export default withNextIntl(withMDX(nextConfig));
