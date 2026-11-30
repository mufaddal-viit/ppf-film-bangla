import 'server-only';
import { siteConfig } from '@/lib/config';
import { customerRepository } from '@/lib/db/repositories/customer.repository';
import type { Installation } from '@/lib/db/repositories/installation.repository';
import { productRepository } from '@/lib/db/repositories/product.repository';
import { rollRepository } from '@/lib/db/repositories/roll.repository';
import { vendorRepository } from '@/lib/db/repositories/vendor.repository';
import { publicEnv } from '@/lib/env.public';
import { getLogoBytes } from './logo';
import type { WarrantyCardData } from './warranty-card';

export function warrantyStatus(installation: Installation, now = new Date()): WarrantyCardData['status'] {
  if (installation.voidedAt) return 'voided';
  return installation.warrantyExpiresAt < now ? 'expired' : 'valid';
}

/**
 * Looks up everything the warranty card prints. An owner sale has no shop or roll: the business
 * is the installation shop and the LOT number is the one typed in with the sale. A customer,
 * product, shop or roll that has since been deleted prints as "—" instead of failing the download.
 */
export async function loadWarrantyCard(installation: Installation): Promise<WarrantyCardData> {
  const [customer, product, vendor, roll, logoBytes] = await Promise.all([
    customerRepository.findById(installation.customerId),
    productRepository.findById(installation.productId),
    vendorRepository.findById(installation.vendorId),
    rollRepository.findById(installation.rollId),
    getLogoBytes(),
  ]);

  const { contact, business, locale } = siteConfig;
  const address = [contact.address.street, contact.address.area, contact.address.city, contact.address.emirate]
    .filter(Boolean)
    .join(', ');

  return {
    warrantyNumber: installation.warrantyNumber,
    status: warrantyStatus(installation),
    installedAt: installation.installedAt,
    warrantyExpiresAt: installation.warrantyExpiresAt,
    area: installation.area,
    metresUsed: installation.metresUsed,
    installer: installation.installer,
    businessName: business.name,
    businessPhone: contact.phone,
    businessAddress: address,
    verifyUrl: `${publicEnv.NEXT_PUBLIC_SITE_URL}/${locale.defaultLocale}/warranty/${installation.warrantyNumber}`,
    logoBytes,
    customerName: customer?.name ?? '',
    customerPhone: customer?.phone ?? '',
    vehicle: customer?.vehicles.find((v) => v.id === installation.vehicleId) ?? null,
    product: product ? `${product.name} (${product.finish})` : '',
    warrantyYears: product?.warrantyYears ?? null,
    vendorShopName: installation.vendorId ? (vendor?.shopName ?? '') : business.name,
    lotNumber: (installation.rollId ? roll?.lotNumber : installation.lotNumber) ?? '',
  };
}
