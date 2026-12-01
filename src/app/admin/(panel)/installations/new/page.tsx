import type { Metadata } from 'next';
import Link from 'next/link';
import { recordSale } from '@/app/actions/admin';
import { AdminForm } from '@/components/admin/admin-form';
import { NewCustomerMenu } from '@/components/admin/new-menu';
import { SaleFields } from '@/components/admin/sale-fields';
import { EmptyState, PageHead, Panel } from '@/components/admin/ui';
import { VehicleChoice } from '@/components/admin/vehicle-choice';
import { ADMIN_ROUTES } from '@/lib/admin/constants';
import { productOptions } from '@/lib/admin/format';
import { NEW_VEHICLE } from '@/lib/admin/installations';
import { requireSession } from '@/lib/auth/session';
import { customerRepository } from '@/lib/db/repositories/customer.repository';
import { productRepository } from '@/lib/db/repositories/product.repository';
import { isStorageConfigured } from '@/lib/storage/r2';
import { PHOTO_ACCEPT } from '@/lib/storage/vehicle-photo';
import { INSTALLED_AT_MAX_AGE_DAYS, installedAtBounds, NOTES_MAX_LENGTH } from '@/lib/warranty/rules';

export const metadata: Metadata = { title: 'Record a sale' };

const SEARCH_LIMIT = 20;
const vehicleLabel = (v: { make: string; model: string; year?: number; plate?: string }) =>
  [v.make, v.model, v.year, v.plate].filter(Boolean).join(' ');

/**
 * Records a sale to one of the owner's own customers and issues its warranty. Step one finds
 * the customer (search, or `?customer=` from the customers list or a customer page); step two is the
 * sale itself, where a new car can be added on the spot. A brand-new customer goes through
 * "Customer + sale" instead, which does everything in one form.
 */
export default async function AdminRecordSalePage({ searchParams }: PageProps<'/admin/installations/new'>) {
  await requireSession();
  const query = await searchParams;
  const customerId = typeof query.customer === 'string' ? query.customer : undefined;
  const q = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '';

  const back = (
    <Link href={ADMIN_ROUTES.installations} className="c-admin-back">
      All installations
    </Link>
  );

  if (!customerId) {
    const { items: matches } = q
      ? await customerRepository.list({ q, own: true }, { skip: 0, limit: SEARCH_LIMIT })
      : { items: [] };
    return (
      <>
        {back}
        <PageHead title="Record a sale" intro="Find the customer. Someone new? Use New, then Customer + sale.">
          <NewCustomerMenu />
        </PageHead>
        <Panel title="Who is the sale for?" className="c-admin-narrow">
          <form method="get" className="c-admin-filters">
            <input
              className="c-input"
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Name, phone or plate"
              maxLength={100}
              autoFocus
            />
            <button className="c-button" type="submit">
              Search
            </button>
          </form>
          {q &&
            (matches.length === 0 ? (
              <EmptyState>
                No customer matches that search.{' '}
                <Link href={ADMIN_ROUTES.installationsNewCustomer}>Add them with the sale</Link>.
              </EmptyState>
            ) : (
              <ul className="c-admin-list">
                {matches.map((c) => (
                  <li key={c.id}>
                    <Link href={`${ADMIN_ROUTES.installationsNew}?customer=${c.id}`} className="c-admin-more">
                      {c.name}
                    </Link>{' '}
                    <span className="c-admin-muted" dir="ltr">
                      {c.phone}
                    </span>
                  </li>
                ))}
              </ul>
            ))}
          {matches.length === SEARCH_LIMIT && (
            <p className="c-admin-muted">Showing the first {SEARCH_LIMIT}. Type more to narrow it down.</p>
          )}
        </Panel>
      </>
    );
  }

  const [customer, products] = await Promise.all([
    customerRepository.findOwnById(customerId),
    productRepository.list(),
  ]);
  const onSale = products.filter((p) => p.active);

  if (!customer) {
    return (
      <>
        {back}
        <PageHead title="Record a sale" />
        <EmptyState>
          That customer does not exist. <Link href={ADMIN_ROUTES.installationsNew}>Find another customer</Link>.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <Link href={`${ADMIN_ROUTES.customers}/${customer.id}`} className="c-admin-back">
        {customer.name}
      </Link>
      <PageHead
        title="Record a sale"
        intro={`For ${customer.name}. Saving issues the warranty card, ready to download and send.`}
      />
      {onSale.length === 0 ? (
        <EmptyState>
          No product is on sale. <Link href={ADMIN_ROUTES.products}>Add or reactivate a product</Link> first.
        </EmptyState>
      ) : (
        <Panel title="Sale details" className="c-admin-narrow">
          <AdminForm action={recordSale} submitLabel="Record sale and issue warranty" className="c-admin-form-grid">
            <input type="hidden" name="customerId" value={customer.id} />
            <VehicleChoice
              vehicles={customer.vehicles.map((v) => ({ id: v.id, label: vehicleLabel(v) }))}
              newValue={NEW_VEHICLE}
            />
            <SaleFields
              products={productOptions(onSale)}
              dates={installedAtBounds(INSTALLED_AT_MAX_AGE_DAYS.owner)}
              maxAgeDays={INSTALLED_AT_MAX_AGE_DAYS.owner}
              notesMaxLength={NOTES_MAX_LENGTH}
              photos={{ enabled: isStorageConfigured(), accept: PHOTO_ACCEPT }}
            />
          </AdminForm>
        </Panel>
      )}
    </>
  );
}
