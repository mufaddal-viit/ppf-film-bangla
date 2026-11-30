import 'server-only';
import { ObjectId, type Filter, type WithId } from 'mongodb';
import { ownerOnlyFilter } from '@/lib/features';
import {
  countersCollection,
  INVOICE_TRANSITIONS,
  invoicesCollection,
  type InvoiceBilledTo,
  type InvoiceDocument,
  type InvoiceLineItem,
  type InvoiceStatus,
} from '../collections';

export type Invoice = Omit<InvoiceDocument, '_id' | 'customerId' | 'vendorId' | 'installationIds'> & {
  id: string;
  customerId: string;
  /** Absent when the owner bills their own sale. */
  vendorId?: string;
  installationIds: string[];
};

export type InvoiceAmounts = {
  lineItems: InvoiceLineItem[];
  subtotal: number;
  vatRate: number;
  vatAmount: number;
  total: number;
};

export type InvoiceInput = InvoiceAmounts & {
  customerId: string;
  vendorId?: string;
  installationIds: string[];
  currency: string;
  notes?: string;
};

export type InvoiceFilter = {
  status?: InvoiceStatus;
  vendorId?: string;
  customerId?: string;
  q?: string;
};

/** A status an invoice can be moved to; drafts are only ever created. */
export type InvoiceTransition = keyof typeof INVOICE_TRANSITIONS;

function toInvoice({ _id, customerId, vendorId, installationIds, ...doc }: WithId<InvoiceDocument>): Invoice {
  return {
    ...doc,
    id: _id.toHexString(),
    customerId: customerId.toHexString(),
    ...(vendorId && { vendorId: vendorId.toHexString() }),
    installationIds: installationIds.map((id) => id.toHexString()),
  };
}

async function nextInvoiceNumber(now: Date): Promise<string> {
  const year = now.getUTCFullYear();
  const result = await (
    await countersCollection()
  ).findOneAndUpdate({ _id: `invoice-${year}` }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
  return `INV-${year}-${String(result!.seq).padStart(5, '0')}`;
}

const escapeRegex = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Admin list. With the vendor portal off, only invoices for the owner's own sales. */
function toQuery({ status, vendorId, customerId, q }: InvoiceFilter): Filter<InvoiceDocument> {
  const query: Filter<InvoiceDocument> = {};
  if (status) query.status = status;
  if (vendorId && ObjectId.isValid(vendorId)) query.vendorId = new ObjectId(vendorId);
  if (customerId && ObjectId.isValid(customerId)) query.customerId = new ObjectId(customerId);
  if (q) {
    query.$or = [{ invoiceNumber: { $regex: escapeRegex(q), $options: 'i' } }];
  }
  // Last, so a vendor filter from the URL cannot widen it.
  Object.assign(query, ownerOnlyFilter());
  return query;
}

/** Vendors never see drafts: those are the owner's work in progress. */
const NOT_DRAFT = { status: { $ne: 'draft' as const } };

export const invoiceRepository = {
  /** Every invoice starts as a draft, without a number. */
  async create(input: InvoiceInput): Promise<{ id: string }> {
    const now = new Date();
    const result = await (
      await invoicesCollection()
    ).insertOne({
      customerId: new ObjectId(input.customerId),
      ...(input.vendorId && { vendorId: new ObjectId(input.vendorId) }),
      installationIds: input.installationIds.map((id) => new ObjectId(id)),
      lineItems: input.lineItems,
      subtotal: input.subtotal,
      vatRate: input.vatRate,
      vatAmount: input.vatAmount,
      total: input.total,
      currency: input.currency,
      status: 'draft',
      ...(input.notes && { notes: input.notes }),
      createdAt: now,
      updatedAt: now,
    });
    return { id: result.insertedId.toHexString() };
  },

  async findById(id: string): Promise<Invoice | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await (await invoicesCollection()).findOne({ _id: new ObjectId(id) });
    return doc ? toInvoice(doc) : null;
  },

  /** The invoice, only if it belongs to this vendor and has been issued. */
  async findByIdForVendor(id: string, vendorId: string): Promise<Invoice | null> {
    if (!ObjectId.isValid(id) || !ObjectId.isValid(vendorId)) return null;
    const doc = await (
      await invoicesCollection()
    ).findOne({ _id: new ObjectId(id), vendorId: new ObjectId(vendorId), ...NOT_DRAFT });
    return doc ? toInvoice(doc) : null;
  },

  /** An invoice for this installation that still counts (not cancelled), if any. */
  async findOpenForInstallation(installationId: string): Promise<Invoice | null> {
    if (!ObjectId.isValid(installationId)) return null;
    const doc = await (
      await invoicesCollection()
    ).findOne({ installationIds: new ObjectId(installationId), status: { $ne: 'cancelled' } });
    return doc ? toInvoice(doc) : null;
  },

  async list(
    filter: InvoiceFilter,
    { skip, limit }: { skip: number; limit: number },
  ): Promise<{ items: Invoice[]; total: number }> {
    const collection = await invoicesCollection();
    const query = toQuery(filter);
    const [docs, total] = await Promise.all([
      collection.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
      collection.countDocuments(query),
    ]);
    return { items: docs.map(toInvoice), total };
  },

  /** Issued, paid and cancelled invoices of this vendor; never drafts. */
  async listForVendor(vendorId: string): Promise<Invoice[]> {
    if (!ObjectId.isValid(vendorId)) return [];
    const docs = await (
      await invoicesCollection()
    )
      .find({ vendorId: new ObjectId(vendorId), ...NOT_DRAFT })
      .sort({ createdAt: -1 })
      .toArray();
    return docs.map(toInvoice);
  },

  /** Replaces line items and totals. Only drafts can be edited; false otherwise. */
  async update(id: string, patch: InvoiceAmounts & { notes?: string }): Promise<boolean> {
    if (!ObjectId.isValid(id)) return false;
    const { notes, ...amounts } = patch;
    const result = await (
      await invoicesCollection()
    ).updateOne(
      { _id: new ObjectId(id), status: 'draft' },
      {
        $set: { ...amounts, ...(notes && { notes }), updatedAt: new Date() },
        ...(!notes && { $unset: { notes: '' } }),
      },
    );
    return result.matchedCount === 1;
  },

  /**
   * Moves the invoice on, only from a status that allows it (INVOICE_TRANSITIONS); the rule is part
   * of the update filter. Issuing gives the number and records who it is billed to. Null when the
   * invoice does not exist or is not in a status this change can start from.
   */
  async transition(id: string, to: InvoiceTransition, billedTo?: InvoiceBilledTo): Promise<Invoice | null> {
    if (!ObjectId.isValid(id)) return null;
    if (to === 'issued' && !billedTo) throw new Error('Issuing an invoice needs who it is billed to.');
    const collection = await invoicesCollection();
    const filter = { _id: new ObjectId(id), status: { $in: [...INVOICE_TRANSITIONS[to]] } };
    // Checked first so a refused change does not use up an invoice number.
    if (to === 'issued' && !(await collection.countDocuments(filter, { limit: 1 }))) return null;

    const now = new Date();
    const set =
      to === 'issued'
        ? { invoiceNumber: await nextInvoiceNumber(now), billedTo, issuedAt: now }
        : to === 'paid'
          ? { paidAt: now }
          : { cancelledAt: now };
    const doc = await collection.findOneAndUpdate(
      filter,
      { $set: { status: to, ...set, updatedAt: now } },
      { returnDocument: 'after' },
    );
    return doc ? toInvoice(doc) : null;
  },
};
