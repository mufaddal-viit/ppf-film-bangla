/**
 * Lead rules without Zod, small enough to send to the browser. The server schema (lead.ts) is built
 * on the same helpers and limits; tests/unit/lead-schema.test.ts keeps the two in agreement.
 * Error messages are codes from messages.json "form.errors".
 */
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/min';

export const NAME_LENGTH = { min: 2, max: 100 };
export const PHONE_MAX_LENGTH = 30;

/** The questions StepLeadForm asks, in order. */
export const LEAD_STEPS = ['name', 'phone'] as const;
export type LeadStep = (typeof LEAD_STEPS)[number];

/** Every error code the lead checks can produce. Each must exist in messages.json "form.errors". */
const FIELD_ERROR_CODES = [
  'required',
  'invalid_phone',
  'invalid_email',
  'too_long',
  'too_short',
  'invalid_year',
  'invalid_option',
  'invalid',
] as const;
export type FieldErrorCode = (typeof FIELD_ERROR_CODES)[number];

export function toFieldErrorCode(code: string | undefined): FieldErrorCode {
  return (FIELD_ERROR_CODES as readonly string[]).includes(code ?? '') ? (code as FieldErrorCode) : 'invalid';
}

/** Normalises any common UAE or international format to E.164, or returns null. */
export function normalizePhone(input: string, region: string): string | null {
  const parsed = parsePhoneNumberFromString(input, region as CountryCode);
  return parsed?.isValid() ? parsed.number : null;
}

/** The number as people write it ("+971 50 123 4567"), for showing it back to the visitor. */
export function formatPhone(input: string, region: string): string {
  return parsePhoneNumberFromString(input, region as CountryCode)?.formatInternational() ?? input.trim();
}

/** One line of text: line breaks and other control characters become spaces (names end up in email subjects). */
export const toSingleLine = (value: string) => value.replace(/[\p{Cc}\s]+/gu, ' ');

/** Checks one answer in the browser, so mistakes show at once. The server checks everything again. */
export function checkLeadStep(step: LeadStep, value: string, phoneRegion: string): FieldErrorCode | null {
  if (value.trim() === '') return 'required';
  if (step === 'phone') {
    const phone = value.trim();
    if (phone.length > PHONE_MAX_LENGTH) return 'too_long';
    return normalizePhone(phone, phoneRegion) ? null : 'invalid_phone';
  }
  const name = toSingleLine(value).trim();
  if (name.length < NAME_LENGTH.min) return 'too_short';
  return name.length > NAME_LENGTH.max ? 'too_long' : null;
}
