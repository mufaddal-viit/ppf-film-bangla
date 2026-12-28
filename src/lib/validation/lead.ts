/**
 * Lead form schema for the server action. The browser uses the small checks in lead-fields.ts
 * instead, so Zod is never sent to visitors: do not import this file from a client component.
 * Built from the field config for a form variant so config decides which fields exist
 * and which are required. Error messages are codes from messages.json "form.errors".
 */
import { z } from 'zod';
import type { LeadFieldName } from '@/lib/config/schema';
import { NAME_LENGTH, normalizePhone, PHONE_MAX_LENGTH, toSingleLine } from './lead-fields';

type LeadFieldConfig = { name: LeadFieldName; required: boolean };

type BuildOptions = {
  fields: readonly LeadFieldConfig[];
  phoneRegion: string;
  serviceSlugs: readonly string[];
};

/** Free text keeps its line breaks and tabs only. */
const toPlainText = (value: string) => value.replace(/[^\P{Cc}\n\t]/gu, '');

const emptyToUndefined = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? undefined : value);

function fieldSchemas({ phoneRegion, serviceSlugs }: Pick<BuildOptions, 'phoneRegion' | 'serviceSlugs'>) {
  const text = (max: number, min = 1, clean = toSingleLine) =>
    z.string({ error: 'required' }).transform(clean).pipe(z.string().trim().min(min, 'too_short').max(max, 'too_long'));
  const maxYear = new Date().getFullYear() + 1;

  return {
    name: text(NAME_LENGTH.max, NAME_LENGTH.min),
    phone: z
      .string({ error: 'required' })
      .trim()
      .max(PHONE_MAX_LENGTH, 'too_long')
      .transform((value, ctx) => {
        const e164 = normalizePhone(value, phoneRegion);
        if (!e164) {
          ctx.addIssue({ code: 'custom', message: 'invalid_phone' });
          return z.NEVER;
        }
        return e164;
      }),
    email: z.string({ error: 'required' }).trim().max(254, 'too_long').pipe(z.email('invalid_email')),
    vehicleMake: text(50),
    vehicleModel: text(50),
    vehicleYear: z.coerce
      .number({ error: 'invalid_year' })
      .int('invalid_year')
      .min(1950, 'invalid_year')
      .max(maxYear, 'invalid_year'),
    service: z.enum(serviceSlugs as [string, ...string[]], { error: 'invalid_option' }),
    preferredTime: text(100),
    message: text(2000, 1, toPlainText),
  } satisfies Record<LeadFieldName, z.ZodType>;
}

export function buildLeadSchema({ fields, ...options }: BuildOptions) {
  const schemas = fieldSchemas(options);
  const shape: Record<string, z.ZodType> = {};
  for (const field of fields) {
    const base = schemas[field.name];
    shape[field.name] = z.preprocess(emptyToUndefined, field.required ? base : base.optional());
  }
  // The fields come from config, so only the caller knows them (ParsedLeadValues).
  return z.object(shape as Record<never, z.ZodType>);
}

/** Typed view of a parsed lead; only fields enabled for the variant are present. */
export type ParsedLeadValues = Partial<{
  name: string;
  phone: string;
  email: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleYear: number;
  service: string;
  preferredTime: string;
  message: string;
}>;

/** Tracking data is optional: a malformed value is dropped, it never blocks the lead. */
const tracked = (max: number) => z.string().max(max).optional().catch(undefined);

/** Attribution captured in the browser and sent with every lead. */
export const leadContextSchema = z.object({
  locale: z.string().min(2).max(8),
  sourcePage: z.string().startsWith('/').max(500),
  landingPage: tracked(500),
  referrer: tracked(500),
  utm: z
    .object({
      source: tracked(100),
      medium: tracked(100),
      campaign: tracked(100),
      term: tracked(100),
      content: tracked(100),
    })
    .optional()
    .catch(undefined),
});
export type LeadContext = z.infer<typeof leadContextSchema>;

/** First error code per field, for display next to each input. */
export function toFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.');
    if (key && !(key in out)) out[key] = issue.message;
  }
  return out;
}
