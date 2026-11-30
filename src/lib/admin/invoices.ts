import 'server-only';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { siteConfig } from '@/lib/config';
import { auditRepository } from '@/lib/db/repositories/audit.repository';
import { customerRepository } from '@/lib/db/repositories/customer.repository';
import { installationRepository } from '@/lib/db/repositories/installation.repository';
import { invoiceRepository, type InvoiceAmounts } from '@/lib/db/repositories/invoice.repository';
import { productRepository } from '@/lib/db/repositories/product.repository';
import { isHiddenVendorRow } from '@/lib/features';
import { pdfText } from '@/lib/pdf/text';
import { VENDOR_ROUTES } from '@/lib/vendor/constants';
import { ActionError, adminAction } from './action';
import { ADMIN_ROUTES } from './constants';

const idSchema = z.string().regex(/^[0-9a-f]{24}$/);

function refresh(id?: string) {
  revalidatePath(ADMIN_ROUTES.invoices);
  if (id) revalidatePath(`${ADMIN_ROUTES.invoices}/${id}`);
  revalidatePath(VENDOR_ROUTES.invoices);
}

const round2 = (value: number) => Math.round(value * 100) / 100;

const money = (label: string, max: number) =>
  z.coerce.number(`Enter the ${label}.`).min(0, `The ${label} cannot be negative.`).max(max);

const vatRateSchema = z.coerce
  .number('Enter the VAT rate.')
  .min(0)
  .max(1, 'Enter the VAT rate as a decimal, e.g. 0.05.');
const notesSchema = pdfText(z.string().trim().max(1000)).optional();

/** What the form sends for a line. The amount is never taken from the form. */
const lineInputSchema = z.object({
  description: pdfText(z.string().trim().min(1).max(200)),
  quantity: z.coerce.number().min(0.01).max(99999),
  unitPrice: money('unit price', 999999),
});

/** Amounts are always computed here from quantity and unit price, never trusted from the browser. */
export function computeAmounts(lines: Array<z.output<typeof lineInputSchema>>, vatRate: number): InvoiceAmounts {
  const lineItems = lines.map((line) => ({ ...line, amount: round2(line.quantity * line.unitPrice) }));
  const subtotal = round2(lineItems.reduce((sum, line) => sum + line.amount, 0));
  const vatAmount = round2(subtotal * vatRate);
  return { lineItems, subtotal, vatRate, vatAmount, total: round2(subtotal + vatAmount) };
}

/** Creates a draft invoice from one installation, its line priced per metre. Owner only. */
export const createInvoice = adminAction({
  name: 'invoice.create',
  role: 'owner',
  schema: z.object({
    installationId: idSchema,
    unitPrice: money('price', 999999),
    vatRate: vatRateSchema,
    notes: notesSchema,
  }),
  async handler(input, session) {
    const installation = await installationRepository.findById(input.installationId);
    if (!installation || isHiddenVendorRow(installation)) throw new ActionError('That installation does not exist.');
    if (installation.voidedAt) throw new ActionError('Cannot invoice a voided installation.');

    const open = await invoiceRepository.findOpenForInstallation(installation.id);
    if (open) {
      throw new ActionError(
        `This installation already has ${open.invoiceNumber ? `invoice ${open.invoiceNumber}` : 'a draft invoice'}. Cancel it first to make a new one.`,
      );
    }

    const [customer, product] = await Promise.all([
      customerRepository.findById(installation.customerId),
      productRepository.findById(installation.productId),
    ]);
    if (!customer) throw new ActionError('The customer of this installation no longer exists.');

    const description = product
      ? `${product.name} (${product.finish}), ${installation.area}, ${installation.metresUsed} m`
      : `Installation ${installation.warrantyNumber}`;
    const amounts = computeAmounts(
      [{ description, quantity: installation.metresUsed, unitPrice: input.unitPrice }],
      input.vatRate,
    );

    const { id } = await invoiceRepository.create({
      ...amounts,
      customerId: customer.id,
      ...(installation.vendorId && { vendorId: installation.vendorId }),
      installationIds: [installation.id],
      currency: siteConfig.locale.currency,
      notes: input.notes || undefined,
    });

    await auditRepository.record(
      session,
      'invoice.created',
      id,
      `${siteConfig.locale.currency} ${amounts.total} for ${installation.warrantyNumber}`,
    );
    refresh();
    redirect(`${ADMIN_ROUTES.invoices}/${id}`);
  },
});

/** Replaces the lines of a draft. Issued invoices cannot change. */
export const updateInvoice = adminAction({
  name: 'invoice.update',
  role: 'owner',
  schema: z.object({
    id: idSchema,
    lineItems: z.preprocess((value) => {
      if (typeof value !== 'string') return value;
      try {
        return JSON.parse(value);
      } catch {
        return undefined;
      }
    }, z.array(lineInputSchema).min(1, 'At least one line item is required.').max(50)),
    vatRate: vatRateSchema,
    notes: notesSchema,
  }),
  async handler(input, session) {
    const existing = await invoiceRepository.findById(input.id);
    if (!existing || isHiddenVendorRow(existing)) throw new ActionError('That invoice does not exist.');
    const amounts = computeAmounts(input.lineItems, input.vatRate);
    if (!(await invoiceRepository.update(input.id, { ...amounts, notes: input.notes || undefined }))) {
      throw new ActionError('Only draft invoices can be edited.');
    }
    await auditRepository.record(session, 'invoice.updated', input.id);
    refresh(input.id);
    return 'Invoice updated.';
  },
});

const STATUS_DONE = { issued: 'issued', paid: 'marked as paid', cancelled: 'cancelled' } as const;
const STATUS_REFUSED = {
  issued: 'Only a draft can be issued.',
  paid: 'Only an issued invoice can be marked as paid.',
  cancelled: 'A paid invoice cannot be cancelled.',
} as const;

/**
 * Moves an invoice on: issue a draft, mark an issued one paid, or cancel one that is not paid.
 * Issuing numbers the invoice and freezes the customer's details on it.
 */
export const setInvoiceStatus = adminAction({
  name: 'invoice.status',
  role: 'owner',
  schema: z.object({ id: idSchema, status: z.enum(['issued', 'paid', 'cancelled']) }),
  async handler({ id, status }, session) {
    const existing = await invoiceRepository.findById(id);
    if (!existing || isHiddenVendorRow(existing)) throw new ActionError('That invoice does not exist.');

    let billedTo;
    if (status === 'issued') {
      const customer = await customerRepository.findById(existing.customerId);
      if (!customer) throw new ActionError('The customer of this invoice no longer exists.');
      billedTo = { name: customer.name, phone: customer.phone, ...(customer.email && { email: customer.email }) };
    }

    const invoice = await invoiceRepository.transition(id, status, billedTo);
    if (!invoice) throw new ActionError(STATUS_REFUSED[status]);

    await auditRepository.record(session, `invoice.${status}`, invoice.invoiceNumber ?? id);
    refresh(id);
    return `Invoice ${invoice.invoiceNumber ?? ''} ${STATUS_DONE[status]}.`.replace('  ', ' ');
  },
});
