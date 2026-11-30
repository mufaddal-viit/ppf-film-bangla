import { redirect } from 'next/navigation';
import { ADMIN_ROUTES } from '@/lib/admin/constants';
import { getSession } from '@/lib/auth/session';
import { installationRepository } from '@/lib/db/repositories/installation.repository';
import { isHiddenVendorRow } from '@/lib/features';
import { logger } from '@/lib/logger';
import { notFoundResponse, PHOTO_RATE_RULE, PRIVATE_HEADERS, rejectEarly } from '@/lib/pdf/response';
import { isStorageConfigured, storage } from '@/lib/storage/r2';
import { thumbKey } from '@/lib/storage/vehicle-photo';

/**
 * The vehicle photo of an installation, for the admin pages. `?size=thumb` gives the 320 px copy
 * (customer page). The bucket is private, so photos are read here, behind the same checks as the
 * warranty card PDF.
 */
export async function GET(request: Request, ctx: RouteContext<'/admin/installations/[id]/photo'>) {
  const { id } = await ctx.params;
  const rejected = await rejectEarly(id, { bucket: 'photo', rule: PHOTO_RATE_RULE });
  if (rejected) return rejected;

  const session = await getSession();
  if (!session) redirect(ADMIN_ROUTES.login);

  const installation = await installationRepository.findById(id);
  const key = installation?.vehiclePhotoKey;
  if (!installation || isHiddenVendorRow(installation) || !key || !isStorageConfigured()) {
    return notFoundResponse();
  }

  try {
    const wantsThumb = new URL(request.url).searchParams.get('size') === 'thumb';
    // A photo saved before thumbnails existed has none: the full photo is sent instead.
    const bytes = (wantsThumb ? await storage.get(thumbKey(key)) : null) ?? (await storage.get(key));
    if (!bytes) return notFoundResponse();
    return new Response(bytes as BodyInit, { headers: { ...PRIVATE_HEADERS, 'Content-Type': 'image/jpeg' } });
  } catch (error) {
    logger.error('vehicle_photo.read_failed', { installationId: id }, error);
    return new Response('The photo could not be loaded.', { status: 502, headers: PRIVATE_HEADERS });
  }
}
