import { redirect } from 'next/navigation';
import { ADMIN_ROUTES } from '@/lib/admin/constants';
import { getSession } from '@/lib/auth/session';
import { invoiceRepository } from '@/lib/db/repositories/invoice.repository';
import { isHiddenVendorRow } from '@/lib/features';
import { invoicePdfResponse, notFoundResponse, rejectEarly } from '@/lib/pdf/response';

/**
 * Invoice PDF for the admin panel, owner only like the invoice pages. Replaces the old public link
 * by invoice number, which anyone could guess. Checks run cheapest first: id format and rate limit,
 * then the session, then the database.
 */
export async function GET(_request: Request, ctx: RouteContext<'/admin/invoices/[id]/pdf'>) {
  const { id } = await ctx.params;
  const rejected = await rejectEarly(id);
  if (rejected) return rejected;

  const session = await getSession();
  if (!session) redirect(ADMIN_ROUTES.login);
  if (session.role !== 'owner') return notFoundResponse();

  const invoice = await invoiceRepository.findById(id);
  if (!invoice || isHiddenVendorRow(invoice)) return notFoundResponse();

  return invoicePdfResponse(invoice, { portal: 'admin', userId: session.userId });
}
