import { describe, expect, it } from 'vitest';
import { buildLeadSchema, leadContextSchema, toFieldErrors, type ParsedLeadValues } from '@/lib/validation/lead';
import { checkLeadStep, formatPhone, LEAD_STEPS, normalizePhone } from '@/lib/validation/lead-fields';

const schema = buildLeadSchema({
  fields: [
    { name: 'name', required: true },
    { name: 'phone', required: true },
    { name: 'email', required: false },
    { name: 'service', required: true },
    { name: 'vehicleYear', required: false },
    { name: 'message', required: false },
  ],
  phoneRegion: 'AE',
  serviceSlugs: ['ceramic-coating'],
});

const valid = { name: 'Sara Ahmed', phone: '050 123 4567', service: 'ceramic-coating' };

describe('normalizePhone', () => {
  it.each([
    ['050 123 4567', '+971501234567'],
    ['+971 50 123 4567', '+971501234567'],
    ['00971501234567', '+971501234567'],
    ['04 200 0000', '+97142000000'],
  ])('normalises %s to E.164', (input, expected) => {
    expect(normalizePhone(input, 'AE')).toBe(expected);
  });

  it('formats the number that is saved, not what was typed', () => {
    expect(formatPhone('call 0501234567', 'AE')).toBe('+971 50 123 4567');
  });

  it('rejects invalid numbers', () => {
    expect(normalizePhone('12345', 'AE')).toBeNull();
  });
});

describe('lead schema', () => {
  it('accepts a valid lead and outputs E.164', () => {
    const result = schema.parse(valid) as ParsedLeadValues;
    expect(result.phone).toBe('+971501234567');
  });

  it('treats empty optional fields as absent', () => {
    const result = schema.parse({ ...valid, email: '', vehicleYear: '', message: '   ' }) as ParsedLeadValues;
    expect(result).not.toHaveProperty('email', '');
    expect(result.email).toBeUndefined();
  });

  it('returns stable error codes per field', () => {
    const result = schema.safeParse({ name: '', phone: '123', email: 'nope', service: 'other' });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(toFieldErrors(result.error)).toEqual({
      name: 'required',
      phone: 'invalid_phone',
      email: 'invalid_email',
      service: 'invalid_option',
    });
  });

  it('keeps control characters out of names but line breaks in messages', () => {
    const result = schema.parse({ ...valid, name: 'Sara\r\nBcc: x\0', message: 'one\ntwo\0' }) as ParsedLeadValues;
    expect(result.name).toBe('Sara Bcc: x');
    expect(result.message).toBe('one\ntwo');
  });

  it('gives the same verdict in the browser as on the server', () => {
    const samples = {
      name: ['', '  ', 'S', ' S ', 'Sa', 'Sara\r\nAhmed', '\0', 'x'.repeat(100), 'x'.repeat(101), 'سارة'],
      phone: ['', ' ', '123', 'abc', '050 123 4567', ' 0501234567 ', '+44 20 7946 0958', '0'.repeat(31), '04 200 0000'],
    };
    for (const step of LEAD_STEPS) {
      for (const value of samples[step]) {
        const result = schema.safeParse({ ...valid, [step]: value });
        const server = result.success ? null : (toFieldErrors(result.error)[step] ?? null);
        expect(checkLeadStep(step, value, 'AE'), `${step}: ${JSON.stringify(value)}`).toBe(server);
      }
    }
  });

  it('refuses query operators in place of text', () => {
    expect(schema.safeParse({ ...valid, name: { $gt: '' } }).success).toBe(false);
  });

  it('drops malformed tracking data instead of refusing the lead', () => {
    const context = { locale: 'en', sourcePage: '/en', landingPage: 5, referrer: 'x'.repeat(501), utm: 'bad' };
    expect(leadContextSchema.parse(context)).toMatchObject({ locale: 'en', sourcePage: '/en' });
  });

  it('enforces length limits', () => {
    const result = schema.safeParse({ ...valid, message: 'x'.repeat(2001) });
    expect(result.success).toBe(false);
  });

  it('rejects implausible vehicle years', () => {
    expect(schema.safeParse({ ...valid, vehicleYear: '1800' }).success).toBe(false);
    expect((schema.parse({ ...valid, vehicleYear: '2024' }) as ParsedLeadValues).vehicleYear).toBe(2024);
  });
});
