import { redirect } from 'next/navigation';
import { isVendorPortalEnabled } from '@/lib/features';
import { installationRepository } from '@/lib/db/repositories/installation.repository';
import { notFoundResponse, rejectEarly, warrantyPdfResponse } from '@/lib/pdf/response';
import { VENDOR_ROUTES } from '@/lib/vendor/constants';
import { getVendorSession } from '@/lib/vendor/session';

/**
 * Warranty card PDF for the vendor portal. Lives under /vendor so the vendor session cookie (scoped
 * to /vendor) is sent with the request. A vendor only gets cards for their own shop; any other id
 * is answered exactly like an id that does not exist.
 */
export async function GET(_request: Request, ctx: RouteContext<'/vendor/installations/[id]/pdf'>) {
  if (!isVendorPortalEnabled()) return notFoundResponse();
  const { id } = await ctx.params;
  const rejected = await rejectEarly(id);
  if (rejected) return rejected;

  const session = await getVendorSession();
  if (!session) redirect(VENDOR_ROUTES.login);
  if (session.mustChangePassword) redirect(VENDOR_ROUTES.account);

  // The shop is part of the query: another shop's installation is simply not found.
  const installation = await installationRepository.findByIdForVendor(id, session.vendorId);
  if (!installation) return notFoundResponse();

  return warrantyPdfResponse(installation, { portal: 'vendor', userId: session.userId });
}
