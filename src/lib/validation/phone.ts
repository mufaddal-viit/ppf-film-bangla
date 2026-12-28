import { z } from 'zod';
import { siteConfig } from '@/lib/config';
import { normalizePhone } from './lead-fields';

/**
 * A customer's phone number from a form, stored as E.164 (+971501234567). Local numbers are read
 * in the business's region, so "050 123 4567" and "+971 50 123 4567" are the same customer. Used
 * by the admin panel and the vendor portal alike, so the per-shop uniqueness rule compares like
 * with like.
 */
export const customerPhoneSchema = z
  .string()
  .trim()
  .max(30, 'Enter a valid phone number.')
  .transform((value, ctx) => {
    const e164 = normalizePhone(value, siteConfig.locale.phoneRegion);
    if (!e164) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid phone number, with the country code if it is abroad.' });
      return z.NEVER;
    }
    return e164;
  });
