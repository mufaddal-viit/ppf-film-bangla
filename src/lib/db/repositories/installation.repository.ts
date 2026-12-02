import 'server-only';
import { ObjectId, type Filter, type WithId } from 'mongodb';
import { ownerOnlyFilter } from '@/lib/features';
import { EXPIRING_WITHIN_DAYS, type InstallationStatus } from '@/lib/admin/installation-filters';
import { countersCollection, installationsCollection, type InstallationDocument } from '../collections';

export type Installation = Omit<InstallationDocument, '_id' | 'customerId' | 'vendorId' | 'rollId'> & {
  id: string;
  customerId: string;
  /** Absent on the owner's own sales. */
  vendorId?: string;
  /** Absent on the owner's own sales. */
  rollId?: string;
};

/** A vendor installation names its shop and roll; an owner sale names neither. */
export type InstallationInput = {
  customerId: string;
  vehicleId: string;
  /** Product id from config/products.ts, with the name and finish it is sold under. */
  productId: string;
  productName: string;
  productFinish: string;
  installer: string;
  area: string;
  metresUsed: number;
  installedAt: Date;
  warrantyExpiresAt: Date;
  hiddenTag?: string;
  notes?: string;
  vehiclePhotoKey?: string;
} & (
  { vendorId: string; rollId: string; lotNumber?: never } | { vendorId?: never; rollId?: never; lotNumber?: string }
);

export type InstallationFilter = {
  vendorId?: string;
  customerId?: string;
  /** Warranty number, installer or area; also matches the installations of `customerIds`. */
  q?: string;
  /** Customers whose name, phone or plate matched `q`. */
  customerIds?: string[];
  productId?: string;
  status?: InstallationStatus;
  /** Installation date range, inclusive, as YYYY-MM-DD. */
  from?: string;
  to?: string;
};

function toInstallation(doc: WithId<InstallationDocument>): Installation {
  return {
    id: doc._id.toHexString(),
    warrantyNumber: doc.warrantyNumber,
    customerId: doc.customerId.toHexString(),
    vehicleId: doc.vehicleId,
    ...(doc.vendorId && { vendorId: doc.vendorId.toHexString() }),
    ...(doc.rollId && { rollId: doc.rollId.toHexString() }),
    ...(doc.lotNumber && { lotNumber: doc.lotNumber }),
    // String(): records made before products moved to config/products.ts hold an ObjectId.
    productId: String(doc.productId),
    ...(doc.productName && { productName: doc.productName }),
    ...(doc.productFinish && { productFinish: doc.productFinish }),
    installer: doc.installer,
    area: doc.area,
    metresUsed: doc.metresUsed,
    installedAt: doc.installedAt,
    warrantyExpiresAt: doc.warrantyExpiresAt,
    ...(doc.hiddenTag && { hiddenTag: doc.hiddenTag }),
    ...(doc.notes && { notes: doc.notes }),
    ...(doc.vehiclePhotoKey && { vehiclePhotoKey: doc.vehiclePhotoKey }),
    ...(doc.cardPdfKey && { cardPdfKey: doc.cardPdfKey }),
    voidedAt: doc.voidedAt,
    voidReason: doc.voidReason,
    createdAt: doc.createdAt,
  };
}

/** Generate the next warranty number: PPF-{YYYY}-{00001}. Atomic via findOneAndUpdate on a counter. */
async function nextWarrantyNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const counterId = `warranty-${year}`;
  const counters = await countersCollection();
  const result = await counters.findOneAndUpdate(
    { _id: counterId },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' },
  );
  const seq = result!.seq;
  return `PPF-${year}-${String(seq).padStart(5, '0')}`;
}

const DAY_MS = 86_400_000;
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Warranty state as of `now`; voided wins over the dates. */
function statusQuery(status: InstallationStatus, now: Date): Filter<InstallationDocument> {
  if (status === 'voided') return { voidedAt: { $exists: true } };
  if (status === 'expired') return { voidedAt: { $exists: false }, warrantyExpiresAt: { $lt: now } };
  if (status === 'expiring') {
    return {
      voidedAt: { $exists: false },
      warrantyExpiresAt: { $gte: now, $lt: new Date(now.getTime() + EXPIRING_WITHIN_DAYS * DAY_MS) },
    };
  }
  return { voidedAt: { $exists: false }, warrantyExpiresAt: { $gte: now } };
}

/** Admin list. With the vendor portal off, only the owner's own sales. */
function toQuery(filter: InstallationFilter, now = new Date()): Filter<InstallationDocument> {
  const { vendorId, customerId, q, customerIds = [], productId, status, from, to } = filter;
  const query: Filter<InstallationDocument> = {};
  if (vendorId && ObjectId.isValid(vendorId)) query.vendorId = new ObjectId(vendorId);
  if (customerId && ObjectId.isValid(customerId)) query.customerId = new ObjectId(customerId);
  if (productId) query.productId = productId;
  if (status) Object.assign(query, statusQuery(status, now));
  // Dates are stored as midnight UTC of the calendar day, so `to` takes the whole of that day.
  if (from || to) {
    query.installedAt = {
      ...(from && { $gte: new Date(`${from}T00:00:00Z`) }),
      ...(to && { $lt: new Date(new Date(`${to}T00:00:00Z`).getTime() + DAY_MS) }),
    };
  }
  if (q) {
    const pattern = { $regex: escapeRegex(q), $options: 'i' };
    const customers = customerIds.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
    query.$or = [
      { warrantyNumber: pattern },
      { installer: pattern },
      { area: pattern },
      { lotNumber: pattern },
      ...(customers.length > 0 ? [{ customerId: { $in: customers } }] : []),
    ];
  }
  // Last, so a vendor filter from the URL cannot widen it.
  Object.assign(query, ownerOnlyFilter());
  return query;
}

export const installationRepository = {
  async create(input: InstallationInput): Promise<{ id: string; warrantyNumber: string }> {
    const warrantyNumber = await nextWarrantyNumber();
    const now = new Date();
    const result = await (
      await installationsCollection()
    ).insertOne({
      warrantyNumber,
      customerId: new ObjectId(input.customerId),
      vehicleId: input.vehicleId,
      ...(input.vendorId && { vendorId: new ObjectId(input.vendorId), rollId: new ObjectId(input.rollId) }),
      ...(input.lotNumber && { lotNumber: input.lotNumber }),
      productId: input.productId,
      productName: input.productName,
      productFinish: input.productFinish,
      installer: input.installer,
      area: input.area,
      metresUsed: input.metresUsed,
      installedAt: input.installedAt,
      warrantyExpiresAt: input.warrantyExpiresAt,
      ...(input.hiddenTag && { hiddenTag: input.hiddenTag }),
      ...(input.notes && { notes: input.notes }),
      ...(input.vehiclePhotoKey && { vehiclePhotoKey: input.vehiclePhotoKey }),
      createdAt: now,
    });
    return { id: result.insertedId.toHexString(), warrantyNumber };
  },

  async findById(id: string): Promise<Installation | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await (await installationsCollection()).findOne({ _id: new ObjectId(id) });
    return doc ? toInstallation(doc) : null;
  },

  /** The installation, only if it was recorded by this vendor. */
  async findByIdForVendor(id: string, vendorId: string): Promise<Installation | null> {
    if (!ObjectId.isValid(id) || !ObjectId.isValid(vendorId)) return null;
    const doc = await (
      await installationsCollection()
    ).findOne({ _id: new ObjectId(id), vendorId: new ObjectId(vendorId) });
    return doc ? toInstallation(doc) : null;
  },

  async findByWarrantyNumber(warrantyNumber: string): Promise<Installation | null> {
    const doc = await (await installationsCollection()).findOne({ warrantyNumber });
    return doc ? toInstallation(doc) : null;
  },

  async list(
    filter: InstallationFilter,
    { skip, limit }: { skip: number; limit: number },
  ): Promise<{ items: Installation[]; total: number }> {
    const collection = await installationsCollection();
    const query = toQuery(filter);
    const [docs, total] = await Promise.all([
      collection.find(query).sort({ installedAt: -1, createdAt: -1 }).skip(skip).limit(limit).toArray(),
      collection.countDocuments(query),
    ]);
    return { items: docs.map(toInstallation), total };
  },

  async listForVendor(vendorId: string): Promise<Installation[]> {
    if (!ObjectId.isValid(vendorId)) return [];
    const docs = await (
      await installationsCollection()
    )
      .find({ vendorId: new ObjectId(vendorId) })
      .sort({ createdAt: -1 })
      .toArray();
    return docs.map(toInstallation);
  },

  /** Pass `vendorId` (from the session) in the vendor portal to see only that shop's installations. */
  async listForCustomer(customerId: string, vendorId?: string): Promise<Installation[]> {
    if (!ObjectId.isValid(customerId) || (vendorId !== undefined && !ObjectId.isValid(vendorId))) return [];
    const docs = await (
      await installationsCollection()
    )
      .find({ customerId: new ObjectId(customerId), ...(vendorId && { vendorId: new ObjectId(vendorId) }) })
      .sort({ createdAt: -1 })
      .toArray();
    return docs.map(toInstallation);
  },

  /** Mark an installation as voided. Returns false if already voided or not found. */
  async void(id: string, reason: string): Promise<Installation | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await (
      await installationsCollection()
    ).findOneAndUpdate(
      { _id: new ObjectId(id), voidedAt: { $exists: false } },
      { $set: { voidedAt: new Date(), voidReason: reason } },
      { returnDocument: 'after' },
    );
    return doc ? toInstallation(doc) : null;
  },

  /**
   * Sets (or, with no key, removes) the vehicle photo of an installation that is not voided.
   * Returns the key it replaced (or '' when there was none), or null when nothing matched.
   */
  async setVehiclePhoto(id: string, key?: string): Promise<string | null> {
    if (!ObjectId.isValid(id)) return null;
    const before = await (
      await installationsCollection()
    ).findOneAndUpdate(
      { _id: new ObjectId(id), voidedAt: { $exists: false } },
      key ? { $set: { vehiclePhotoKey: key } } : { $unset: { vehiclePhotoKey: '' } },
      { returnDocument: 'before', projection: { vehiclePhotoKey: 1 } },
    );
    return before ? (before.vehiclePhotoKey ?? '') : null;
  },

  /** Records the stored warranty card file of an installation. */
  async setCardPdfKey(id: string, key: string): Promise<void> {
    if (!ObjectId.isValid(id)) return;
    await (await installationsCollection()).updateOne({ _id: new ObjectId(id) }, { $set: { cardPdfKey: key } });
  },

  async countForVendor(vendorId: string): Promise<number> {
    if (!ObjectId.isValid(vendorId)) return 0;
    return (await installationsCollection()).countDocuments({ vendorId: new ObjectId(vendorId) });
  },
};
