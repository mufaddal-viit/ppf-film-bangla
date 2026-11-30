import type { WarrantyCardData } from '@/lib/pdf/warranty-card';

/**
 * What the public warranty page may show of a card. Warranty numbers are sequential and easy to
 * guess, so anything that identifies the car owner or helps fake a claim is left out or masked:
 *   - owner: initials only; email and phone hidden
 *   - plate hidden; VIN shows its last 4 characters, enough to match the card to the car
 *   - hidden tag hidden (it exists to catch fake claims), notes and photo left out
 * Everything else (the shop's public contact details, product, dates, coverage) is printed as is.
 */

export const PRIVATE = null;
/** A value on the public card: text, or PRIVATE for a field that exists but is hidden here. */
export type PublicValue = string | typeof PRIVATE;
export type PublicField = { label: string; value: PublicValue; wide?: boolean };
export type PublicSection = { title: string; fields: PublicField[]; accent?: boolean };

export type PublicCard = {
  warrantyNumber: string;
  status: WarrantyCardData['status'];
  brand: string;
  sections: PublicSection[];
};

const isoDate = (date: Date) => date.toISOString().slice(0, 10);
const trimNumber = (value: number) => String(Number(value.toFixed(2)));

/** "Fatima Ahmed" -> "F. A." (at most three initials). */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((word) => `${[...word][0]!.toUpperCase()}.`)
    .join(' ');
}

/** "LNNBBDEE5TC029999" -> "•••• 9999". */
export function vinTail(vin: string | undefined): string {
  return vin ? `•••• ${vin.slice(-4)}` : '';
}

/** Hidden when there is something to hide; an empty field stays empty ("—"). */
const hidden = (value: string | undefined): PublicValue => (value ? PRIVATE : '');

export function toPublicCard(data: WarrantyCardData): PublicCard {
  const { customer, vehicle, shop, product, film } = data;
  return {
    warrantyNumber: data.warrantyNumber,
    status: data.status,
    brand: data.businessName,
    sections: [
      {
        title: 'Car Owner',
        fields: [
          { label: 'Full Name', value: initials(customer.name) },
          { label: 'Email', value: hidden(customer.email) },
          { label: 'Phone Number', value: hidden(customer.phone) },
        ],
      },
      {
        title: 'Vehicle Details',
        fields: [
          { label: 'Year', value: vehicle?.year ? String(vehicle.year) : '' },
          { label: 'Brand', value: vehicle?.make ?? '' },
          { label: 'Model', value: vehicle?.model ?? '' },
          { label: 'Trim', value: vehicle?.trim ?? '' },
          { label: 'VIN Number', value: vinTail(vehicle?.vin) },
          { label: 'License Plate', value: hidden(vehicle?.plate) },
        ],
      },
      {
        title: 'Installation Shop Details',
        fields: [
          { label: 'Shop Name', value: shop.name },
          { label: 'Installer Name', value: shop.installer },
          { label: 'Email', value: shop.email },
          { label: 'Phone', value: shop.phone },
          { label: 'Address', value: shop.address, wide: true },
        ],
      },
      {
        title: 'Product Details',
        accent: true,
        fields: [
          { label: 'Installation Date', value: isoDate(data.installedAt) },
          { label: 'Product Installed', value: product ? `${product.name} (${product.finish})` : '' },
          { label: 'LOT Number', value: data.lotNumber },
          { label: 'Hidden Tag', value: hidden(data.hiddenTag) },
          { label: 'Coverage Period', value: `Until ${isoDate(data.warrantyExpiresAt)}` },
          {
            label: 'Size',
            value: film.widthCm
              ? `${trimNumber(film.widthCm)} cm x ${trimNumber(film.metresUsed)} m`
              : `${trimNumber(film.metresUsed)} m`,
          },
          { label: 'Coverage', value: data.coverage },
        ],
      },
    ],
  };
}
