/**
 * Filters of the admin installations list, read from the URL. Anything malformed is dropped
 * rather than failing the page, so a hand-edited link shows a wider list instead of an error.
 */
import { findProduct } from '@/lib/products';

export const INSTALLATION_STATUSES = ['active', 'expiring', 'expired', 'voided'] as const;
export type InstallationStatus = (typeof INSTALLATION_STATUSES)[number];

export const STATUS_LABELS: Record<InstallationStatus, string> = {
  active: 'Active',
  expiring: 'Expiring in 30 days',
  expired: 'Expired',
  voided: 'Voided',
};

/** "Expiring" means the warranty ends within this many days. */
export const EXPIRING_WITHIN_DAYS = 30;

export type InstallationListFilters = {
  q?: string;
  productId?: string;
  status?: InstallationStatus;
  /** Installation date range, inclusive, as YYYY-MM-DD. */
  from?: string;
  to?: string;
  vendorId?: string;
};

const OBJECT_ID = /^[0-9a-f]{24}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value.trim() : '');

/** A real calendar date in YYYY-MM-DD form, or undefined. */
export function isoDate(value: string): string | undefined {
  if (!ISO_DATE.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : undefined;
}

export function parseInstallationFilters(
  query: Record<string, string | string[] | undefined>,
  { allowVendor = false } = {},
): InstallationListFilters {
  const q = one(query.q).slice(0, 100);
  const productId = one(query.product);
  const status = one(query.status) as InstallationStatus;
  const vendorId = one(query.vendor);
  let from = isoDate(one(query.from));
  let to = isoDate(one(query.to));
  // A range typed backwards still means the days between the two dates.
  if (from && to && from > to) [from, to] = [to, from];
  return {
    ...(q && { q }),
    ...(findProduct(productId) && { productId }),
    ...(INSTALLATION_STATUSES.includes(status) && { status }),
    ...(from && { from }),
    ...(to && { to }),
    ...(allowVendor && OBJECT_ID.test(vendorId) && { vendorId }),
  };
}

/** The filters back as a query string (without `?`), for pagination links. */
export function filtersToSearch(filters: InstallationListFilters, page?: number): string {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.productId) params.set('product', filters.productId);
  if (filters.status) params.set('status', filters.status);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.vendorId) params.set('vendor', filters.vendorId);
  if (page && page > 1) params.set('page', String(page));
  return params.toString();
}

export const hasFilters = (filters: InstallationListFilters) => Object.keys(filters).length > 0;
