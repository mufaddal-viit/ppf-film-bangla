import 'server-only';
import { createHash } from 'node:crypto';
import { siteConfig } from '@/lib/config';
import { customerRepository } from '@/lib/db/repositories/customer.repository';
import type { Installation } from '@/lib/db/repositories/installation.repository';
import { rollRepository } from '@/lib/db/repositories/roll.repository';
import { vendorRepository } from '@/lib/db/repositories/vendor.repository';
import { publicEnv } from '@/lib/env.public';
import { soldProduct } from '@/lib/products';
import { getLogoBytes } from './logo';
import { CARD_LAYOUT_VERSION, type WarrantyCardData } from './warranty-card';

export function warrantyStatus(installation: Installation, now = new Date()): WarrantyCardData['status'] {
  if (installation.voidedAt) return 'voided';
  return installation.warrantyExpiresAt < now ? 'expired' : 'valid';
}

/**
 * Looks up everything the warranty card prints. An owner sale has no shop or roll: the business
 * is the installation shop and the LOT number is the one typed in with the sale. The product prints
 * as sold (name and finish stored on the sale). A customer, shop or roll that has since been deleted
 * prints as "—" instead of failing the download.
 */
export async function loadWarrantyCard(installation: Installation): Promise<WarrantyCardData> {
  const [customer, vendor, roll, logoBytes] = await Promise.all([
    customerRepository.findById(installation.customerId),
    vendorRepository.findById(installation.vendorId),
    rollRepository.findById(installation.rollId),
    getLogoBytes(),
  ]);

  const { contact, business, locale, warrantyCard } = siteConfig;
  // The cards keep an address even though the website publishes none (config/site.ts warrantyCard).
  const businessAddress =
    warrantyCard?.address ??
    [contact.address?.street, contact.address?.area, contact.address?.city, contact.address?.emirate]
      .filter(Boolean)
      .join(', ');
  const vehicle = customer?.vehicles.find((v) => v.id === installation.vehicleId);
  const shop = installation.vendorId
    ? {
        name: vendor?.shopName ?? '',
        email: vendor?.email ?? '',
        phone: vendor?.phone ?? '',
        address: vendor?.address ?? '',
      }
    : { name: business.name, email: contact.email, phone: contact.phone, address: businessAddress };

  return {
    warrantyNumber: installation.warrantyNumber,
    status: warrantyStatus(installation),
    installedAt: installation.installedAt,
    warrantyExpiresAt: installation.warrantyExpiresAt,
    verifyUrl: `${publicEnv.NEXT_PUBLIC_SITE_URL}/${locale.defaultLocale}/warranty/${installation.warrantyNumber}`,
    businessName: business.name,
    logoBytes,
    customer: { name: customer?.name ?? '', email: customer?.email ?? '', phone: customer?.phone ?? '' },
    vehicle: vehicle
      ? {
          make: vehicle.make,
          model: vehicle.model,
          year: vehicle.year,
          trim: vehicle.trim,
          vin: vehicle.vin,
          plate: vehicle.plate,
        }
      : null,
    shop: { ...shop, installer: installation.installer },
    product: soldProduct(installation),
    lotNumber: (installation.rollId ? roll?.lotNumber : installation.lotNumber) ?? '',
    hiddenTag: installation.hiddenTag ?? '',
    coverage: installation.area,
    film: { metresUsed: installation.metresUsed, widthCm: installation.rollId ? roll?.widthCm : undefined },
    notes: installation.notes ?? '',
    vehiclePhotoKey: installation.vehiclePhotoKey,
  };
}

/**
 * A fingerprint of everything the card prints: the same fingerprint means the same PDF. Any change
 * (a corrected email, a new photo, voided, expired, a new logo or layout) gives a new one, so a
 * stored card is never served out of date. The photo counts by its key: a new photo gets a new key.
 */
export function cardFingerprint(data: WarrantyCardData): string {
  const { logoBytes, ...printed } = data;
  return createHash('sha256')
    .update(CARD_LAYOUT_VERSION)
    .update(JSON.stringify(printed))
    .update(logoBytes ?? new Uint8Array())
    .digest('hex')
    .slice(0, 32);
}
