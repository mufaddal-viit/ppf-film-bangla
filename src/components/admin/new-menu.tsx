import { ChevronDown, Plus } from 'lucide-react';
import Link from 'next/link';
import { ADMIN_ROUTES } from '@/lib/admin/constants';

/**
 * One "New" button with a menu: add only the customer, or the customer and their sale in one form.
 * A native <details> menu, so it works before any script has loaded.
 */
export function NewCustomerMenu() {
  return (
    <details className="c-admin-menu">
      <summary className="c-button" data-variant="primary">
        <Plus className="h-4 w-4" aria-hidden="true" focusable="false" />
        New
        <ChevronDown className="h-4 w-4" aria-hidden="true" focusable="false" />
      </summary>
      <div className="c-admin-menu-list">
        <Link href={ADMIN_ROUTES.customersNew}>
          <strong>Add customer</strong>
          <small>The person, with their car if you have it.</small>
        </Link>
        <Link href={ADMIN_ROUTES.installationsNewCustomer}>
          <strong>Customer + sale</strong>
          <small>A new customer, their car and the sale in one form.</small>
        </Link>
      </div>
    </details>
  );
}
