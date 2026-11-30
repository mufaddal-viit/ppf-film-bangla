import 'server-only';
import { siteConfig } from '@/lib/config';
import { customerRepository } from '@/lib/db/repositories/customer.repository';
import type { Installation } from '@/lib/db/repositories/installation.repository';
import type { Invoice } from '@/lib/db/repositories/invoice.repository';
import { vendorRepository } from '@/lib/db/repositories/vendor.repository';
import { logger } from '@/lib/logger';
import { rateLimit } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { generateInvoicePdf } from './invoice';
import { getLogoBytes } from './logo';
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

/** Builds the warranty card for an installation the caller is already allowed to see. */
export async function warrantyPdfResponse(installation: Installation, requestedBy: RequestedBy): Promise<Response> {
  const context = { warrantyNumber: installation.warrantyNumber, ...requestedBy };
  try {
    const data = await loadWarrantyCard(installation);
    if (hasUnprintableText(data)) logger.warn('warranty_pdf.unprintable_text', context);
    const bytes = await generateWarrantyCardPdf(data);
    logger.info('warranty_pdf.generated', context);
    return pdfFile(bytes, installation.warrantyNumber);
  } catch (error) {
    logger.error('warranty_pdf.failed', context, error);
    return new Response('The warranty card could not be generated. Please try again.', {
      status: 500,
      headers: PRIVATE_HEADERS,
    });
  }
}
