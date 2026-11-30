import 'server-only';
import { siteConfig } from '@/lib/config';
import { customerRepository } from '@/lib/db/repositories/customer.repository';
import { installationRepository, type Installation } from '@/lib/db/repositories/installation.repository';
import type { Invoice } from '@/lib/db/repositories/invoice.repository';
import { vendorRepository } from '@/lib/db/repositories/vendor.repository';
import { logger } from '@/lib/logger';
import { rateLimit, type RateLimitRule } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { isStorageConfigured, storage } from '@/lib/storage/r2';
import { cardPhoto } from '@/lib/storage/vehicle-photo';
import { generateInvoicePdf } from './invoice';
import { getLogoBytes } from './logo';
import { generateWarrantyCardPdf, hasUnprintableText, type WarrantyCardData } from './warranty-card';
import { cardFingerprint, loadWarrantyCard } from './warranty-data';

/** Per IP, shared by every PDF route. Generous for staff, tight enough to stop a flood. */
export const PDF_RATE_RULE = { requests: 30, windowSeconds: 60 };
/** Per IP, for vehicle photos. A customer page shows a thumbnail per sale and vehicle, so higher. */
export const PHOTO_RATE_RULE = { requests: 120, windowSeconds: 60 };

const OBJECT_ID = /^[0-9a-f]{24}$/;

/** Never cached anywhere and never indexed: these files hold personal data. */
export const PRIVATE_HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

export const notFoundResponse = () => new Response('Not found.', { status: 404, headers: PRIVATE_HEADERS });

/**
 * The cheap checks every PDF route runs before touching the database: the id must look like an id,
 * and the caller's IP must be under the rate limit. Returns the response to send, or null to go on.
 */
export async function rejectEarly(
  id: string,
  { bucket, rule }: { bucket: string; rule: RateLimitRule } = { bucket: 'pdf', rule: PDF_RATE_RULE },
): Promise<Response | null> {
  if (!OBJECT_ID.test(id)) return notFoundResponse();
  const { ip } = await getRequestMeta();
  const { success } = await rateLimit(bucket, ip, rule);
  if (!success) {
    logger.warn(`${bucket}.rate_limited`, { ip });
    return new Response('Too many requests. Try again in a minute.', {
      status: 429,
      headers: { ...PRIVATE_HEADERS, 'Retry-After': String(rule.windowSeconds) },
    });
  }
  return null;
}

type RequestedBy = { portal: 'admin' | 'vendor'; userId: string };

function pdfFile(bytes: Uint8Array, name: string): Response {
  const filename = name.replace(/[^A-Za-z0-9-]/g, '') || 'document';
  return new Response(new Uint8Array(bytes) as BodyInit, {
    headers: {
      ...PRIVATE_HEADERS,
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename}.pdf"`,
    },
  });
}

/**
 * Builds the PDF of an invoice the caller is already allowed to see. An issued invoice prints the
 * billing details frozen when it was issued; a draft prints the customer as they are now.
 */
export async function invoicePdfResponse(invoice: Invoice, requestedBy: RequestedBy): Promise<Response> {
  const context = { invoiceId: invoice.id, ...requestedBy };
  try {
    const [customer, vendor, logoBytes] = await Promise.all([
      invoice.billedTo ? null : customerRepository.findById(invoice.customerId),
      vendorRepository.findById(invoice.vendorId),
      getLogoBytes(),
    ]);
    const billedTo =
      invoice.billedTo ?? (customer && { name: customer.name, phone: customer.phone, email: customer.email });
    const { contact, business } = siteConfig;
    const bytes = await generateInvoicePdf({
      invoice,
      businessName: business.name,
      businessPhone: contact.phone,
      businessAddress: [contact.address.street, contact.address.area, contact.address.city, contact.address.emirate]
        .filter(Boolean)
        .join(', '),
      businessEmail: contact.email,
      logoBytes,
      customerName: billedTo?.name ?? '',
      customerPhone: billedTo?.phone ?? '',
      customerEmail: billedTo?.email,
      vendorShopName: vendor?.shopName,
    });
    logger.info('invoice_pdf.generated', context);
    return pdfFile(bytes, invoice.invoiceNumber ?? 'draft-invoice');
  } catch (error) {
    logger.error('invoice_pdf.failed', context, error);
    return new Response('The invoice could not be generated. Please try again.', {
      status: 500,
      headers: PRIVATE_HEADERS,
    });
  }
}

/**
 * The warranty card for an installation the caller is already allowed to see. With file storage
 * set up, the first download stores the card in R2 and later downloads are served from there, for
 * as long as nothing printed on it changes (see cardFingerprint). Storage problems never fail a
 * download: the card is generated instead.
 */
export async function warrantyPdfResponse(installation: Installation, requestedBy: RequestedBy): Promise<Response> {
  const context = { warrantyNumber: installation.warrantyNumber, ...requestedBy };
  try {
    const data = await loadWarrantyCard(installation);
    if (hasUnprintableText(data)) logger.warn('warranty_pdf.unprintable_text', context);
    const bytes = await storedOrNewCard(installation, data, context);
    return pdfFile(bytes, installation.warrantyNumber);
  } catch (error) {
    logger.error('warranty_pdf.failed', context, error);
    return new Response('The warranty card could not be generated. Please try again.', {
      status: 500,
      headers: PRIVATE_HEADERS,
    });
  }
}

type LogContext = { warrantyNumber: string; portal: string; userId: string };

async function storedOrNewCard(installation: Installation, data: WarrantyCardData, context: LogContext) {
  const useStorage = isStorageConfigured();
  const key = `warranty-cards/${installation.id}/${cardFingerprint(data)}.pdf`;

  if (useStorage && installation.cardPdfKey === key) {
    try {
      const stored = await storage.get(key);
      if (stored) {
        logger.info('warranty_pdf.served_stored', context);
        return stored;
      }
    } catch (error) {
      logger.warn('warranty_pdf.storage_read_failed', context, error);
    }
  }

  const photo = useStorage ? await loadCardPhoto(data.vehiclePhotoKey, context) : { ok: !data.vehiclePhotoKey };
  const bytes = await generateWarrantyCardPdf(data, photo.bytes);
  logger.info('warranty_pdf.generated', context);
  // A card drawn without its photo because the photo could not be read is not kept.
  if (useStorage && photo.ok) await storeCard(installation, key, bytes, context);
  return bytes;
}

/** The vehicle photo cropped for the card. `ok` is false when there is a photo that could not be read. */
async function loadCardPhoto(
  key: string | undefined,
  context: LogContext,
): Promise<{ bytes?: Uint8Array; ok: boolean }> {
  if (!key) return { ok: true };
  try {
    const stored = await storage.get(key);
    if (stored) return { bytes: await cardPhoto(stored), ok: true };
    logger.warn('warranty_pdf.photo_missing', context);
  } catch (error) {
    logger.warn('warranty_pdf.photo_failed', context, error);
  }
  return { ok: false };
}

/** Stores a new card and records it on the installation; the card it replaces is deleted. */
async function storeCard(installation: Installation, key: string, bytes: Uint8Array, context: LogContext) {
  try {
    await storage.put(key, bytes, 'application/pdf');
    if (installation.cardPdfKey === key) return;
    await installationRepository.setCardPdfKey(installation.id, key);
    if (installation.cardPdfKey) await storage.delete(installation.cardPdfKey);
  } catch (error) {
    logger.warn('warranty_pdf.store_failed', context, error);
  }
}
