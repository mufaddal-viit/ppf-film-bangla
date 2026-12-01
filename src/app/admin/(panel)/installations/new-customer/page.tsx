import type { Metadata } from 'next';
import Link from 'next/link';
import { recordSaleForNewCustomer } from '@/app/actions/admin';
import { AdminForm } from '@/components/admin/admin-form';
import { CustomerFields } from '@/components/admin/customer-fields';
import { SaleFields } from '@/components/admin/sale-fields';
import { EmptyState, PageHead, Panel } from '@/components/admin/ui';
import { VehicleFields } from '@/components/admin/vehicle-fields';
import { ADMIN_ROUTES } from '@/lib/admin/constants';
import { productOptions } from '@/lib/admin/format';
import { requireSession } from '@/lib/auth/session';
import { productRepository } from '@/lib/db/repositories/product.repository';
import { isStorageConfigured } from '@/lib/storage/r2';
import { PHOTO_ACCEPT } from '@/lib/storage/vehicle-photo';
import { INSTALLED_AT_MAX_AGE_DAYS, installedAtBounds, NOTES_MAX_LENGTH } from '@/lib/warranty/rules';

export const metadata: Metadata = { title: 'Customer + sale' };

/**
 * A walk-in: the new customer, their car and the sale in one form and one save. Saving adds the
 * customer and issues the warranty card. A phone number that is already a customer saves nothing.
 */
export default async function AdminCustomerSalePage() {
  await requireSession();
  const onSale = (await productRepository.list()).filter((p) => p.active);

  return (
    <>
      <Link href={ADMIN_ROUTES.customers} className="c-admin-back">
        All customers
      </Link>
      <PageHead
        title="Customer + sale"
        intro="A new customer, their car and the sale in one go. Saving issues the warranty card."
      />
      {onSale.length === 0 ? (
        <EmptyState>
          No product is on sale. <Link href={ADMIN_ROUTES.products}>Add or reactivate a product</Link> first.
        </EmptyState>
      ) : (
        <Panel className="c-admin-narrow">
          <AdminForm
            action={recordSaleForNewCustomer}
            submitLabel="Add customer and issue warranty"
            className="c-admin-form-grid"
          >
            <div className="c-admin-form-section">
              <h3>Customer</h3>
              <p>Already a customer? Find them under Customers and use Record sale instead.</p>
            </div>
            <CustomerFields />
            <div className="c-admin-form-section">
              <h3>Vehicle</h3>
            </div>
            <VehicleFields />
            <div className="c-admin-form-section">
              <h3>Sale</h3>
            </div>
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
