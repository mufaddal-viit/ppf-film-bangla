import { redirect } from 'next/navigation';
import { invoiceRepository } from '@/lib/db/repositories/invoice.repository';
import { isVendorPortalEnabled } from '@/lib/features';
import { invoicePdfResponse, notFoundResponse, rejectEarly } from '@/lib/pdf/response';
import { VENDOR_ROUTES } from '@/lib/vendor/constants';
import { getVendorSession } from '@/lib/vendor/session';

/**
 * Invoice PDF for the vendor portal (pro version). A vendor only gets its own shop's invoices, and
 * never drafts; any other id is answered exactly like an id that does not exist.
 */
export async function GET(_request: Request, ctx: RouteContext<'/vendor/invoices/[id]/pdf'>) {
  if (!isVendorPortalEnabled()) return notFoundResponse();
  const { id } = await ctx.params;
  const rejected = await rejectEarly(id);
  if (rejected) return rejected;

  const session = await getVendorSession();
  if (!session) redirect(VENDOR_ROUTES.login);
  if (session.mustChangePassword) redirect(VENDOR_ROUTES.account);

  // Shop and "not a draft" are part of the query.
  const invoice = await invoiceRepository.findByIdForVendor(id, session.vendorId);
  if (!invoice) return notFoundResponse();

  return invoicePdfResponse(invoice, { portal: 'vendor', userId: session.userId });
}
