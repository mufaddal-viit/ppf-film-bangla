import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState, PageHead, Pill } from '@/components/admin/ui';
import { ADMIN_ROUTES } from '@/lib/admin/constants';
import { adminDates, metres } from '@/lib/admin/format';
import {
  filtersToSearch,
  hasFilters,
  INSTALLATION_STATUSES,
  parseInstallationFilters,
  STATUS_LABELS,
} from '@/lib/admin/installation-filters';
import { requireSession } from '@/lib/auth/session';
import { siteConfig } from '@/lib/config';
import { customerRepository } from '@/lib/db/repositories/customer.repository';
import { installationRepository } from '@/lib/db/repositories/installation.repository';
import { productRepository } from '@/lib/db/repositories/product.repository';
import { vendorRepository } from '@/lib/db/repositories/vendor.repository';
import { isVendorPortalEnabled } from '@/lib/features';
import { businessToday } from '@/lib/warranty/rules';

export const metadata: Metadata = { title: 'Installations' };

const PAGE_SIZE = 50;

export default async function AdminInstallationsPage({ searchParams }: PageProps<'/admin/installations'>) {
  await requireSession();
  const query = await searchParams;
  const page = Math.max(1, Number(query.page) || 1);
  // Shops exist only in the pro version.
  const showShops = isVendorPortalEnabled();
  const filters = parseInstallationFilters(query, { allowVendor: showShops });
  const filtered = hasFilters(filters);

  // The search also finds a sale by its customer's name, phone or plate.
  const customerIds = filters.q ? await customerRepository.idsMatching(filters.q) : [];
  const { items: installations, total } = await installationRepository.list(
    { ...filters, customerIds },
    { skip: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE },
  );
  const format = adminDates(siteConfig.locale.timezone);
  const today = businessToday();

  // Related names, one query each.
  const [products, vendors, customers] = await Promise.all([
    productRepository.list(),
    showShops ? vendorRepository.list() : [],
    customerRepository.findMany(installations.map((i) => i.customerId)),
  ]);
  const productMap = new Map(products.map((p) => [p.id, p.name]));
  const vendorMap = new Map(vendors.map((v) => [v.id, v.shopName]));
  const customerMap = new Map(customers.map((c) => [c.id, c.name]));

  const pages = Math.ceil(total / PAGE_SIZE);
  const pageHref = (n: number) => `${ADMIN_ROUTES.installations}?${filtersToSearch(filters, n)}`;
  const count = `${total} installation${total !== 1 ? 's' : ''}`;

  return (
    <>
      <PageHead title="Installations" intro={filtered ? `${count} match these filters.` : `${count} total.`}>
        <Link href={ADMIN_ROUTES.installationsNew} className="c-button" data-variant="primary">
          Record a sale
        </Link>
      </PageHead>

      <form method="get" action={ADMIN_ROUTES.installations} className="c-admin-filters">
        <label className="c-admin-field">
          <span>Search</span>
          <input
            className="c-input"
            type="search"
            name="q"
            defaultValue={filters.q}
            maxLength={100}
            placeholder="Warranty #, customer, phone, plate, installer"
          />
        </label>
        <label className="c-admin-field">
          <span>Product</span>
          <select className="c-input" name="product" defaultValue={filters.productId ?? ''}>
            <option value="">All products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.active ? '' : ' (retired)'}
              </option>
            ))}
          </select>
        </label>
        <label className="c-admin-field">
          <span>Status</span>
          <select className="c-input" name="status" defaultValue={filters.status ?? ''}>
            <option value="">Any status</option>
            {INSTALLATION_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </label>
        <label className="c-admin-field">
          <span>Installed from</span>
          <input className="c-input" type="date" name="from" defaultValue={filters.from} max={today} />
        </label>
        <label className="c-admin-field">
          <span>Installed to</span>
          <input className="c-input" type="date" name="to" defaultValue={filters.to} max={today} />
        </label>
        {showShops && (
          <label className="c-admin-field">
            <span>Vendor</span>
            <select className="c-input" name="vendor" defaultValue={filters.vendorId ?? ''}>
              <option value="">All vendors</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.shopName}
                </option>
              ))}
            </select>
          </label>
        )}
        <button className="c-button" data-variant="primary" type="submit">
          Apply
        </button>
        {filtered && (
          <Link href={ADMIN_ROUTES.installations} className="c-admin-more">
            Clear
          </Link>
        )}
      </form>

      {installations.length === 0 ? (
        <EmptyState>{filtered ? 'No installations match these filters.' : 'No installations recorded yet.'}</EmptyState>
      ) : (
        <>
          <div className="c-admin-table">
            <table>
              <thead>
                <tr>
                  <th>Warranty #</th>
                  <th>Customer</th>
                  <th>Product</th>
                  {showShops && <th>Vendor</th>}
                  <th>Area</th>
                  <th>Film</th>
                  <th>Installed</th>
                  <th>Expires</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {installations.map((inst) => {
                  const now = new Date();
                  const isVoided = !!inst.voidedAt;
                  const isExpired = !isVoided && inst.warrantyExpiresAt < now;
                  const tone = isVoided ? 'muted' : isExpired ? 'warning' : 'success';
                  const label = isVoided ? 'Voided' : isExpired ? 'Expired' : 'Active';
                  return (
                    <tr key={inst.id}>
                      <td data-cell="title">
                        <Link href={`${ADMIN_ROUTES.installations}/${inst.id}`}>{inst.warrantyNumber}</Link>
                      </td>
                      <td data-label="Customer">
                        {customerMap.has(inst.customerId) ? (
                          <Link href={`${ADMIN_ROUTES.customers}/${inst.customerId}`}>
                            {customerMap.get(inst.customerId)}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td data-label="Product">{productMap.get(inst.productId) ?? '—'}</td>
                      {showShops && (
                        <td data-label="Vendor">
                          {inst.vendorId ? (vendorMap.get(inst.vendorId) ?? '—') : 'Your business'}
                        </td>
                      )}
                      <td data-label="Area">{inst.area}</td>
                      <td data-label="Film">{metres(inst.metresUsed)}</td>
                      <td data-label="Installed">{format.date(inst.installedAt)}</td>
                      <td data-label="Expires">{format.date(inst.warrantyExpiresAt)}</td>
                      <td data-cell="status">
                        <Pill tone={tone}>{label}</Pill>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pages > 1 && (
            <nav className="c-admin-pagination" aria-label="Pages">
              {page > 1 && <Link href={pageHref(page - 1)}>Previous</Link>}
              <span>
                Page {page} of {pages}
              </span>
              {page < pages && <Link href={pageHref(page + 1)}>Next</Link>}
            </nav>
          )}
        </>
      )}
    </>
  );
}
