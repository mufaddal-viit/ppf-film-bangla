import { z } from 'zod';
import { pdfText } from '@/lib/pdf/text';

/** Optional vehicle details printed on the warranty card. Shared by the admin and vendor forms. */

/** e.g. "GXR". Empty means not given. */
export const trimSchema = pdfText(z.string().trim().max(40, 'The trim is too long.'));

/**
 * 17-character VIN, stored uppercase. Letters I, O and Q are never used in a VIN, so a typed
 * O for 0 is caught here instead of being printed on the card. Empty means not given.
 */
export const vinSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, '').toUpperCase())
  .pipe(z.union([z.literal(''), z.string().regex(/^[A-HJ-NPR-Z0-9]{17}$/, 'Enter the 17-character VIN.')]));
