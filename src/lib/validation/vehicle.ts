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

const maxYear = new Date().getFullYear() + 1;
const yearSchema = z.union([z.literal(''), z.coerce.number().int().min(1950).max(maxYear, 'Enter a valid year.')]);
const plateSchema = pdfText(z.string().trim().max(20));
const nameSchema = (message: string) => pdfText(z.string().trim().min(1, message).max(40));

/** A vehicle that must be given: make and model required, the rest optional. */
export const vehicleShape = {
  make: nameSchema('Enter the make, for example Toyota.'),
  model: nameSchema('Enter the model.'),
  year: yearSchema,
  trim: trimSchema,
  vin: vinSchema,
  plate: plateSchema,
};

/**
 * A vehicle that may be left out (add customer, add a car with a sale). All fields optional here;
 * `requireMakeAndModel` makes make and model required as soon as any car field is filled in.
 */
export const optionalVehicleShape = {
  make: pdfText(z.string().trim().max(40)).optional().default(''),
  model: pdfText(z.string().trim().max(40)).optional().default(''),
  year: yearSchema.optional().default(''),
  trim: trimSchema.optional().default(''),
  vin: vinSchema.optional().default(''),
  plate: plateSchema.optional().default(''),
};

type VehicleInput = { make: string; model: string; year: number | ''; trim: string; vin: string; plate: string };

export const hasVehicleInput = (v: VehicleInput) =>
  [v.make, v.model, v.trim, v.vin, v.plate].some(Boolean) || v.year !== '';

export function requireMakeAndModel(v: VehicleInput, ctx: z.RefinementCtx) {
  if (!v.make) ctx.addIssue({ code: 'custom', path: ['make'], message: 'Enter the make, for example Toyota.' });
  if (!v.model) ctx.addIssue({ code: 'custom', path: ['model'], message: 'Enter the model.' });
}

/** Form fields to the stored vehicle: empty optional fields are left out. */
export function toVehicle({ make, model, year, trim, vin, plate }: VehicleInput) {
  return {
    make,
    model,
    ...(year !== '' && { year }),
    ...(trim && { trim }),
    ...(vin && { vin }),
    ...(plate && { plate }),
  };
}
