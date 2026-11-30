import { notFound } from 'next/navigation';
import { featuresConfig } from '@/lib/config';

/**
 * Feature switches read at request time, so tests can mock this module. Kept free of server-only
 * imports because the request proxy uses it too.
 */
export function isVendorPortalEnabled(): boolean {
  return featuresConfig.vendorPortal;
}

/**
 * For pages and route handlers that belong to the vendor portal, or to the admin pages that manage
 * vendors and their stock: answers 404 while the portal is switched off, exactly like a page that
 * does not exist.
 */
export function requireVendorPortal(): void {
  if (!isVendorPortalEnabled()) notFound();
}

/** Filter that keeps only the owner's own rows (no shop), while the vendor portal is switched off. */
export function ownerOnlyFilter(): { vendorId?: { $exists: false } } {
  return isVendorPortalEnabled() ? {} : { vendorId: { $exists: false } };
}

/** True when a row belongs to a shop and the vendor portal is switched off, so it must stay hidden. */
export function isHiddenVendorRow(row: { vendorId?: string | null }): boolean {
  return !isVendorPortalEnabled() && Boolean(row.vendorId);
}
