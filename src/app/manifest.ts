import type { MetadataRoute } from 'next';
import { siteConfig } from '@/lib/config';
import { getSite } from '@/lib/content';
import { themeBackground } from '@/lib/theme';

/** Web app manifest (Add to Home Screen). Icons are made by `pnpm assets:brand`. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const site = await getSite(siteConfig.locale.defaultLocale);
  return {
    name: site.name,
    short_name: site.name,
    description: site.description,
    lang: siteConfig.locale.defaultLocale,
    start_url: `/${siteConfig.locale.defaultLocale}`,
    display: 'standalone',
    background_color: themeBackground(),
    theme_color: themeBackground(),
    categories: ['auto', 'business'],
    icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/brand/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
