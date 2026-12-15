/**
 * Builds every icon and the shared-link image from the logo, so they always match it.
 *
 *   pnpm assets:brand
 *
 * Source: public/brand/logo-phantom.png (transparent PNG). Output:
 *   src/app/favicon.ico            16/32/48 px, browser tabs and Google results
 *   src/app/icon.png               192 px
 *   src/app/apple-icon.png         180 px, iOS home screen (no transparency)
 *   public/brand/icon-192.png      web manifest
 *   public/brand/icon-512.png      web manifest
 *   public/brand/icon-maskable-512.png  Android adaptive icon (logo inside the safe zone)
 *   public/og/phantom-ppf.jpg           1200x630, Open Graph / X / WhatsApp previews
 * The tagline and contact line on the share image are read from config and content.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { content } from '../content/en/index.ts';
import { seo } from '../config/seo.ts';
import { site } from '../config/site.ts';
import type { SiteConfig } from '../src/lib/config/schema.ts';

const root = path.resolve(import.meta.dirname, '..');
const LOGO = path.join(root, 'public/brand/logo-phantom.png');
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };
const INK = '#14161a';
const BLUE = '#1f6fe0';

/** Logo centred on a white square, `fill` = share of the width the logo may take. */
async function squareIcon(size: number, fill: number): Promise<Buffer> {
  const logo = await sharp(LOGO)
    .trim()
    .resize({ width: Math.round(size * fill), height: Math.round(size * fill), fit: 'inside' })
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: WHITE } })
    .composite([{ input: logo, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** ICO container holding PNG images (supported by every current browser). */
function ico(images: Array<{ size: number; png: Buffer }>): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, png }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

const escapeXml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function shareImage(): Promise<Buffer> {
  const { width, height } = seo.defaultOgImage;
  const domain = new URL(process.env.OG_DOMAIN ?? 'https://phantom-ppf.com').host;
  const phone = site.contact.phone.replace(/^\+971(\d{2})(\d{3})(\d{4})$/, '+971 $1 $2 $3');
  const font = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
  // The city is added only when config/site.ts publishes an address.
  const { address }: SiteConfig['contact'] = site.contact;
  const services = ['PPF', 'Ceramic Coating', 'Window Tinting', 'Detailing', address?.city].filter(Boolean).join(' · ');
  const text = `
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ffffff"/>
          <stop offset="1" stop-color="#eef2f8"/>
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#bg)"/>
      <rect x="0" y="${height - 96}" width="${width}" height="96" fill="${INK}"/>
      <rect x="0" y="${height - 100}" width="${width}" height="4" fill="${BLUE}"/>
      <text x="${width / 2}" y="372" text-anchor="middle" font-family="${font}" font-size="44" font-weight="700" fill="${INK}">${escapeXml(content.common.tagline)}</text>
      <text x="${width / 2}" y="430" text-anchor="middle" font-family="${font}" font-size="28" fill="#4a5160">${escapeXml(services)}</text>
      <text x="64" y="${height - 36}" font-family="${font}" font-size="30" font-weight="700" fill="#ffffff">${escapeXml(domain)}</text>
      <text x="${width - 64}" y="${height - 36}" text-anchor="end" font-family="${font}" font-size="30" fill="#ffffff">${escapeXml(phone)}</text>
    </svg>`;
  const logo = await sharp(LOGO).trim().resize({ width: 560 }).toBuffer();
  return sharp(Buffer.from(text))
    .composite([{ input: logo, top: 70, left: Math.round((width - 560) / 2) }])
    .flatten({ background: WHITE })
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();
}

async function write(relative: string, data: Buffer) {
  const file = path.join(root, relative);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, data);
  console.log(`  ${relative}  ${(data.length / 1024).toFixed(1)} KB`);
}

const favicon = await Promise.all([16, 32, 48].map(async (size) => ({ size, png: await squareIcon(size, 0.98) })));
await write('src/app/favicon.ico', ico(favicon));
await write('src/app/icon.png', await squareIcon(192, 0.9));
await write('src/app/apple-icon.png', await squareIcon(180, 0.84));
await write('public/brand/icon-192.png', await squareIcon(192, 0.9));
await write('public/brand/icon-512.png', await squareIcon(512, 0.9));
// Android crops maskable icons to a circle: keep the logo inside the central 80%.
await write('public/brand/icon-maskable-512.png', await squareIcon(512, 0.7));
await write(seo.defaultOgImage.src.replace(/^\//, 'public/'), await shareImage());
