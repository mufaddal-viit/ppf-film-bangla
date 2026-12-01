import type { Metadata } from 'next';
import Link from 'next/link';
import { createCustomer } from '@/app/actions/admin';
import { AdminForm } from '@/components/admin/admin-form';
import { CustomerFields } from '@/components/admin/customer-fields';
import { PageHead, Panel } from '@/components/admin/ui';
import { VehicleFields } from '@/components/admin/vehicle-fields';
import { ADMIN_ROUTES } from '@/lib/admin/constants';
import { requireSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Add customer' };

/** Adds a customer, with their car straight away if it is known. A sale can follow on the next screen. */
export default async function AdminNewCustomerPage() {
  await requireSession();
  return (
    <>
      <Link href={ADMIN_ROUTES.customers} className="c-admin-back">
        All customers
      </Link>
      <PageHead
        title="Add customer"
        intro="Add their car now if you have the details, or later on their page. Selling today? Use New, then Customer + sale."
      />
      <Panel className="c-admin-narrow">
        <AdminForm action={createCustomer} submitLabel="Add customer" className="c-admin-form-grid">
          <CustomerFields />
          <div className="c-admin-form-section">
            <h3>Car (optional)</h3>
            <p>Fill in make and model to add a car, or leave it all empty to skip.</p>
          </div>
          <VehicleFields optional />
        </AdminForm>
      </Panel>
    </>
  );
}
