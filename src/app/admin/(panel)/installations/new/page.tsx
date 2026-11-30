import type { Metadata } from 'next';
import Link from 'next/link';
import { recordSale } from '@/app/actions/admin';
import { AdminForm } from '@/components/admin/admin-form';
import { PhotoInput } from '@/components/admin/photo-input';
import { PhotoUnavailable } from '@/components/admin/photo-unavailable';
import { EmptyState, Field, PageHead, Panel } from '@/components/admin/ui';
import { ADMIN_ROUTES, ROLL_LIMITS } from '@/lib/admin/constants';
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
 * Records a sale to one of the owner's own customers and issues its warranty card. Step one finds
 * the customer (search, or `?customer=` from the customer page); step two is the sale itself, so
 * the form never has to load every customer.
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
        <PageHead title="Record a sale" intro="First find the customer. A new customer? Add them, then come back.">
          <Link href={ADMIN_ROUTES.customersNew} className="c-button">
            Add customer
          </Link>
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
              <EmptyState>No customer matches that search.</EmptyState>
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
  const dates = installedAtBounds(INSTALLED_AT_MAX_AGE_DAYS.owner);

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

  const customerHref = `${ADMIN_ROUTES.customers}/${customer.id}`;
  const blocker =
    customer.vehicles.length === 0 ? (
      <>
        {customer.name} has no vehicle yet. <Link href={customerHref}>Add the vehicle on their page</Link>, then come
        back.
      </>
    ) : onSale.length === 0 ? (
      <>
        No product is on sale. <Link href={ADMIN_ROUTES.products}>Add or reactivate a product</Link> first.
      </>
    ) : null;

  return (
    <>
      <Link href={customerHref} className="c-admin-back">
        {customer.name}
      </Link>
      <PageHead
        title="Record a sale"
        intro={`For ${customer.name}. Saving issues the warranty card, ready to download and send.`}
      />
      {blocker ? (
        <EmptyState>{blocker}</EmptyState>
      ) : (
        <Panel title="Sale details" className="c-admin-narrow">
          <AdminForm action={recordSale} submitLabel="Record sale and issue warranty" className="c-admin-form-grid">
            <input type="hidden" name="customerId" value={customer.id} />
            <Field label="Vehicle">
              <select
                className="c-input"
                name="vehicleId"
                defaultValue={customer.vehicles.length === 1 ? customer.vehicles[0]!.id : ''}
                required
              >
                <option value="" disabled>
                  Choose a vehicle
                </option>
                {customer.vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {vehicleLabel(v)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Product" hint="Sets the warranty period.">
              <select className="c-input" name="productId" defaultValue="" required>
                <option value="" disabled>
                  Choose a product
                </option>
                {onSale.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.finish}), {p.warrantyYears} {p.warrantyYears === 1 ? 'year' : 'years'}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Area covered" hint="e.g. Full front, hood, fenders, mirrors">
              <input className="c-input" name="area" autoComplete="off" maxLength={200} required />
            </Field>
            <Field label="Fitted by" hint="Name of the installer, printed on the card.">
              <input className="c-input" name="installer" autoComplete="off" minLength={2} maxLength={100} required />
            </Field>
            <Field label="Metres used" half>
              <input
                className="c-input"
                type="number"
                name="metresUsed"
                min={ROLL_LIMITS.lengthM.min}
                max={ROLL_LIMITS.lengthM.max}
                step={0.01}
                inputMode="decimal"
                required
              />
            </Field>
            <Field label="LOT number" hint="Optional, from the roll label." half>
              <input className="c-input" name="lotNumber" autoComplete="off" maxLength={40} />
            </Field>
            <Field label="Installation date" hint={`Today or up to ${INSTALLED_AT_MAX_AGE_DAYS.owner} days ago.`} half>
              <input
                className="c-input"
                type="date"
                name="installedAt"
                defaultValue={dates.max}
                min={dates.min}
                max={dates.max}
                required
              />
            </Field>
            <Field label="Hidden tag" hint="Optional, the number on the tag hidden on the car." half>
              <input className="c-input" name="hiddenTag" autoComplete="off" maxLength={40} />
            </Field>
            <Field label="Notes" hint="Optional, printed on the warranty card.">
              <textarea className="c-input" name="notes" rows={3} maxLength={NOTES_MAX_LENGTH} />
            </Field>
            <Field label="Vehicle photo" hint="Optional, printed on the warranty card. You can also add it later.">
              {isStorageConfigured() ? <PhotoInput accept={PHOTO_ACCEPT} /> : <PhotoUnavailable />}
            </Field>
          </AdminForm>
        </Panel>
      )}
    </>
  );
}
