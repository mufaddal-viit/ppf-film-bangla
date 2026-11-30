import { z } from 'zod';
import { siteConfig } from '@/lib/config';
import { pdfText } from '@/lib/pdf/text';

/**
 * Rules for recording an installation, shared by the admin panel (owner sales) and the vendor
 * portal, so a warranty cannot be dated differently depending on where it was entered.
 */

/** How far back an installation date may go: the owner may enter past sales, a shop only recent ones. */
export const INSTALLED_AT_MAX_AGE_DAYS = { owner: 365, vendor: 30 } as const;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's calendar date where the business is (config/site.ts timezone), as YYYY-MM-DD. */
export function businessToday(now = new Date(), timeZone = siteConfig.locale.timezone): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** `min` and `max` for the date input, matching what installedAtSchema accepts. */
export function installedAtBounds(maxAgeDays: number, now = new Date()): { min: string; max: string } {
  const today = businessToday(now);
  return { min: addDays(today, -maxAgeDays), max: today };
}

/**
 * The installation date from a date input (YYYY-MM-DD), stored as midnight UTC of that calendar
 * day, the same way warranty cards print it. Refuses impossible dates (2026-02-30), dates after
 * today in the business timezone, and dates more than `maxAgeDays` ago.
 */
export function installedAtSchema(maxAgeDays: number, now: () => Date = () => new Date()) {
  return z
    .string('Enter the installation date.')
    .trim()
    .regex(ISO_DATE, 'Enter the installation date.')
    .transform((value, ctx) => {
      const date = new Date(`${value}T00:00:00Z`);
      if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        ctx.addIssue({ code: 'custom', message: 'Enter a real date.' });
        return z.NEVER;
      }
      const today = businessToday(now());
      if (value > today) {
        ctx.addIssue({ code: 'custom', message: 'The installation date cannot be in the future.' });
        return z.NEVER;
      }
      if (value < addDays(today, -maxAgeDays)) {
        ctx.addIssue({ code: 'custom', message: `The installation date can be at most ${maxAgeDays} days ago.` });
        return z.NEVER;
      }
      return date;
    });
}

/**
 * Warranty end: the same calendar day `years` later. A start on 29 February ends on 28 February
 * in a year without one, instead of rolling over into March.
 */
export function warrantyExpiry(installedAt: Date, years: number): Date {
  const year = installedAt.getUTCFullYear() + years;
  const month = installedAt.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(installedAt.getUTCDate(), lastDay)));
}

/** LOT number as printed on a roll of film. Used for allocated rolls and owner sales alike. */
export const lotNumberSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/\s+/g, ' '))
  .pipe(
    z
      .string()
      .min(3, 'Enter the LOT number printed on the roll.')
      .max(40, 'The LOT number is too long.')
      .regex(/^[A-Za-z0-9][A-Za-z0-9 ./_-]*$/, 'A LOT number can hold letters, numbers, spaces and . / _ - only.'),
  );

/** Number of the hidden tag placed on the vehicle. Optional. */
export const hiddenTagSchema = z
  .string()
  .trim()
  .max(40, 'The hidden tag is too long.')
  .regex(/^[A-Za-z0-9 ./_-]*$/, 'A hidden tag can hold letters, numbers, spaces and . / _ - only.');

/** Notes printed on the warranty card: three short lines at most. Optional. */
export const NOTES_MAX_LENGTH = 300;
export const cardNotesSchema = pdfText(
  z.string().trim().max(NOTES_MAX_LENGTH, `Keep the notes under ${NOTES_MAX_LENGTH} characters.`),
);
