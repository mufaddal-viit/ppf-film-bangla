import 'server-only';
import type { Installation } from '@/lib/db/repositories/installation.repository';
import { logger } from '@/lib/logger';
import { rateLimit } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { generateWarrantyCardPdf, hasUnprintableText } from './warranty-card';
import { loadWarrantyCard } from './warranty-data';

/** Per IP, shared by every PDF route. Generous for staff, tight enough to stop a flood. */
export const PDF_RATE_RULE = { requests: 30, windowSeconds: 60 };

const OBJECT_ID = /^[0-9a-f]{24}$/;

/** Never cached anywhere and never indexed: these files hold personal data. */
const PRIVATE_HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

export const notFoundResponse = () => new Response('Not found.', { status: 404, headers: PRIVATE_HEADERS });

/**
 * The cheap checks every PDF route runs before touching the database: the id must look like an id,
 * and the caller's IP must be under the rate limit. Returns the response to send, or null to go on.
 */
export async function rejectEarly(id: string): Promise<Response | null> {
  if (!OBJECT_ID.test(id)) return notFoundResponse();
  const { ip } = await getRequestMeta();
  const { success } = await rateLimit('pdf', ip, PDF_RATE_RULE);
  if (!success) {
    logger.warn('pdf.rate_limited', { ip });
    return new Response('Too many requests. Try again in a minute.', {
      status: 429,
      headers: { ...PRIVATE_HEADERS, 'Retry-After': String(PDF_RATE_RULE.windowSeconds) },
    });
  }
  return null;
}

/** Builds the warranty card for an installation the caller is already allowed to see. */
export async function warrantyPdfResponse(
  installation: Installation,
  requestedBy: { portal: 'admin' | 'vendor'; userId: string },
): Promise<Response> {
  const context = { warrantyNumber: installation.warrantyNumber, ...requestedBy };
  try {
    const data = await loadWarrantyCard(installation);
    if (hasUnprintableText(data)) logger.warn('warranty_pdf.unprintable_text', context);
    const bytes = await generateWarrantyCardPdf(data);
    logger.info('warranty_pdf.generated', context);
    const filename = installation.warrantyNumber.replace(/[^A-Za-z0-9-]/g, '') || 'warranty';
    return new Response(new Uint8Array(bytes) as BodyInit, {
      headers: {
        ...PRIVATE_HEADERS,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${filename}.pdf"`,
      },
    });
  } catch (error) {
    logger.error('warranty_pdf.failed', context, error);
    return new Response('The warranty card could not be generated. Please try again.', {
      status: 500,
      headers: PRIVATE_HEADERS,
    });
  }
}
