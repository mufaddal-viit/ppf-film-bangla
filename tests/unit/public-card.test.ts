import { describe, expect, it } from 'vitest';
import type { WarrantyCardData } from '@/lib/pdf/warranty-card';
import { initials, PRIVATE, toPublicCard, vinTail } from '@/lib/warranty/public-card';

const card: WarrantyCardData = {
  warrantyNumber: 'PPF-2026-00002',
  status: 'valid',
  installedAt: new Date('2026-11-30'),
  warrantyExpiresAt: new Date('2038-11-30'),
  verifyUrl: 'https://www.example.ae/en/warranty/PPF-2026-00002',
  businessName: 'Phantom PPF',
  customer: { name: 'Fatima Ahmed', email: 'fatima@example.com', phone: '+971554444444' },
  vehicle: { make: 'Range Rover', model: 'Sport', year: 2024, trim: 'HSE', vin: 'SALWA2BE4LA123456', plate: 'D 99999' },
  shop: { name: 'Phantom PPF', installer: 'Omar', email: 'info@example.com', phone: '+971501234567', address: 'Dubai' },
  product: { name: 'Phantom 7.5mil', finish: 'Gloss' },
  lotNumber: '4555',
  hiddenTag: 'HT-SECRET-77',
  coverage: 'Full front',
  film: { metresUsed: 5 },
  notes: 'Customer lives at villa 12, gate code 4321',
  vehiclePhotoKey: 'vehicle-photos/0b0e7c1e-0000-4000-8000-000000000001.jpg',
};

describe('public warranty card', () => {
  it('never contains the owner’s contact details, the plate, full VIN, hidden tag, notes or photo', () => {
    const json = JSON.stringify(toPublicCard(card));
    for (const secret of [
      'Fatima',
      'Ahmed',
      'fatima@example.com',
      '+971554444444',
      'D 99999',
      'SALWA2BE4LA',
      'HT-SECRET-77',
      'villa 12',
      'vehicle-photos',
    ]) {
      expect(json).not.toContain(secret);
    }
  });

  it('shows what proves the card is genuine', () => {
    const fields = Object.fromEntries(
      toPublicCard(card).sections.flatMap((s) => s.fields.map((f) => [`${s.title}/${f.label}`, f.value])),
    );
    expect(fields['Car Owner/Full Name']).toBe('F. A.');
    expect(fields['Car Owner/Email']).toBe(PRIVATE);
    expect(fields['Vehicle Details/VIN Number']).toBe('•••• 3456');
    expect(fields['Vehicle Details/License Plate']).toBe(PRIVATE);
    expect(fields['Product Details/Hidden Tag']).toBe(PRIVATE);
    expect(fields['Product Details/Coverage Period']).toBe('Until 2038-11-30');
    expect(fields['Installation Shop Details/Phone']).toBe('+971501234567');
  });

  it('leaves empty fields empty instead of calling them private', () => {
    const bare = toPublicCard({ ...card, customer: { name: '', email: '', phone: '' }, hiddenTag: '', vehicle: null });
    const values = bare.sections.flatMap((s) => s.fields.map((f) => f.value));
    expect(values.filter((v) => v === PRIVATE)).toHaveLength(0);
    expect(initials('  ')).toBe('');
    expect(vinTail(undefined)).toBe('');
  });
});
