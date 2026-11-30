import 'server-only';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { rateLimit } from '@/lib/security/rate-limit';

/**
 * The one vehicle photo of an installation. Whatever is uploaded is decoded and re-encoded, so
 * only a plain JPEG is ever stored: no metadata (camera GPS location included), no hidden payload.
 */

/** The browser shrinks photos before upload; this is the server's own limit. */
export const MAX_PHOTO_BYTES = 2.5 * 1024 * 1024;
export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp';

const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp']);
/** Refuses decompression bombs: a small file that decodes to a huge image. */
const MAX_INPUT_PIXELS = 40_000_000;
const STORED_MAX_SIDE = 1600;
/** Small copy for lists (customer page), so a page of thumbnails does not download full photos. */
const THUMB_MAX_SIDE = 320;

/**
 * Re-encoding a photo is the heaviest work the server does, so uploads are limited per user even
 * though only signed-in staff can upload. Generous for real work, a wall for a script.
 */
export const PHOTO_UPLOAD_RULE = { requests: 20, windowSeconds: 600 };

export async function photoUploadAllowed(userId: string): Promise<boolean> {
  return (await rateLimit('photo-upload', userId, PHOTO_UPLOAD_RULE)).success;
}

/** The photo frame on the card is 64 x 40 mm: 16:10, about 300 dpi at this size. */
const CARD_PHOTO = { width: 760, height: 475, radius: 36 };

export class PhotoError extends Error {}

export const newPhotoKey = () => `vehicle-photos/${randomUUID()}.jpg`;
/** The thumbnail is stored next to its photo: vehicle-photos/{uuid}-thumb.jpg. */
export const thumbKey = (photoKey: string) => photoKey.replace(/\.jpg$/, '-thumb.jpg');

/**
 * Validates an uploaded photo and returns the JPEGs to store: the photo and its thumbnail.
 * Throws PhotoError with a message for the form.
 */
export async function processVehiclePhoto(file: File): Promise<{ photo: Uint8Array; thumb: Uint8Array }> {
  if (file.size > MAX_PHOTO_BYTES) throw new PhotoError('The photo is too large. Use one under 2.5 MB.');
  const input = Buffer.from(await file.arrayBuffer());

  let format: string | undefined;
  try {
    ({ format } = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).metadata());
  } catch {
    throw new PhotoError('That file is not a photo we can read. Use a JPEG, PNG or WebP image.');
  }
  if (!format || !ALLOWED_FORMATS.has(format)) {
    throw new PhotoError('Use a JPEG, PNG or WebP photo.');
  }

  try {
    const photo = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
      .rotate() // apply the camera's orientation before the metadata is dropped
      .resize(STORED_MAX_SIDE, STORED_MAX_SIDE, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    const thumb = await sharp(photo)
      .resize(THUMB_MAX_SIDE, THUMB_MAX_SIDE, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 78 })
      .toBuffer();
    return { photo: new Uint8Array(photo), thumb: new Uint8Array(thumb) };
  } catch {
    throw new PhotoError('That photo could not be processed. Try another one.');
  }
}

/** The stored photo cropped to fill the card's frame, with rounded corners on white. */
export async function cardPhoto(stored: Uint8Array): Promise<Uint8Array> {
  const { width, height, radius } = CARD_PHOTO;
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
      `<rect width="${width}" height="${height}" rx="${radius}" ry="${radius}"/></svg>`,
  );
  // Two passes: sharp always composites last, so the corners are cut first and filled white after.
  const rounded = await sharp(stored, { limitInputPixels: MAX_INPUT_PIXELS })
    .resize(width, height, { fit: 'cover', position: 'centre' })
    .ensureAlpha()
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer();
  const output = await sharp(rounded).flatten({ background: '#ffffff' }).jpeg({ quality: 85 }).toBuffer();
  return new Uint8Array(output);
}
