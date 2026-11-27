import { redirect } from 'next/navigation';
import { ADMIN_ROUTES } from '@/lib/admin/constants';
import { getSession } from '@/lib/auth/session';
import { installationRepository } from '@/lib/db/repositories/installation.repository';
import { notFoundResponse, rejectEarly, warrantyPdfResponse } from '@/lib/pdf/response';

/**
 * Warranty card PDF for the admin panel. Lives under /admin so the admin session cookie (scoped to
 * /admin) is sent with the request. Owners only, like the installation pages.
 */
export async function GET(_request: Request, ctx: RouteContext<'/admin/installations/[id]/pdf'>) {
  const { id } = await ctx.params;
  const rejected = await rejectEarly(id);
  if (rejected) return rejected;

  const session = await getSession();
  if (!session) redirect(ADMIN_ROUTES.login);
  if (session.role !== 'owner') return notFoundResponse();

  const installation = await installationRepository.findById(id);
  if (!installation) return notFoundResponse();

  return warrantyPdfResponse(installation, { portal: 'admin', userId: session.userId });
}
