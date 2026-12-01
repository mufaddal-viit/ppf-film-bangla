import 'server-only';
import { randomUUID } from 'node:crypto';
import { ObjectId, type Filter, type UpdateFilter, type WithId } from 'mongodb';
import { RETARGET_AFTER_DAYS, type CustomerSegment } from '@/lib/admin/constants';
import { ownerOnlyFilter } from '@/lib/features';
import { customersCollection, type CustomerDocument, type CustomerVehicle } from '../collections';

export type Customer = Omit<CustomerDocument, '_id'> & { id: string };

export type CustomerFilter = {
  q?: string;
  segment?: CustomerSegment;
  tag?: string;
  /** Only the owner's own customers (no shop), e.g. when picking who a sale is for. */
  own?: boolean;
};

type CustomerDetails = Pick<CustomerDocument, 'name' | 'phone' | 'tags' | 'marketingOptIn'> & { email?: string };

function toCustomer({ _id, ...doc }: WithId<CustomerDocument>): Customer {
  return { id: _id.toHexString(), ...doc };
}

/**
 * The owner's own customers: no shop. Admin changes only ever reach these, because a shop's client
 * is the shop's to edit and the admin may only view it. Always part of the query filter itself.
 */
const OWN = { vendorId: { $exists: false } } as const;

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const retargetCutoff = () => new Date(Date.now() - RETARGET_AFTER_DAYS * 86_400_000);

/** Admin list, stats, tags and export. With the vendor portal off, only the owner's own customers. */
function toQuery({ q, segment, tag, own }: CustomerFilter): Filter<CustomerDocument> {
  const query: Filter<CustomerDocument> = own ? { ...OWN } : { ...ownerOnlyFilter() };
  if (segment === 'opted-in' || segment === 'due') query.marketingOptIn = true;
  if (segment === 'due') {
    query.$and = [{ $or: [{ lastContactedAt: { $exists: false } }, { lastContactedAt: { $lt: retargetCutoff() } }] }];
  }
  if (tag) query.tags = tag;
  if (q) {
    const pattern = { $regex: escapeRegex(q), $options: 'i' };
    query.$or = [
      { name: pattern },
      { phone: pattern },
      { email: pattern },
      { 'vehicles.make': pattern },
      { 'vehicles.model': pattern },
      { 'vehicles.plate': pattern },
    ];
  }
  return query;
}

async function updateOne(id: string, update: UpdateFilter<CustomerDocument>): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false;
  const result = await (await customersCollection()).updateOne({ _id: new ObjectId(id), ...OWN }, update);
  return result.matchedCount === 1;
}

const touch = () => ({ updatedAt: new Date() });

/** A customer holds at most this many vehicles, so a document cannot be grown without limit. */
export const MAX_VEHICLES = 20;
/** Part of an update filter: matches only while the array has fewer than MAX_VEHICLES entries. */
const hasRoomForVehicle = { [`vehicles.${MAX_VEHICLES - 1}`]: { $exists: false } };

export const customerRepository = {
  async list(filter: CustomerFilter, { skip, limit }: { skip: number; limit: number }) {
    const collection = await customersCollection();
    const query = toQuery(filter);
    const [docs, total] = await Promise.all([
      collection.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
      collection.countDocuments(query),
    ]);
    return { items: docs.map(toCustomer), total };
  },

  async findById(id: string): Promise<Customer | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await (await customersCollection()).findOne({ _id: new ObjectId(id) });
    return doc ? toCustomer(doc) : null;
  },

  // ------------------------------------------------------------------ owner's own customers
  // Customers with no shop: the people the owner sells to directly. Owner sales and lead
  // conversion only ever touch these, so a vendor's client can never be sold to or merged into.

  /** The customer, only if it is one of the owner's own (no shop). */
  async findOwnById(id: string): Promise<Customer | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await (await customersCollection()).findOne({ _id: new ObjectId(id), ...OWN });
    return doc ? toCustomer(doc) : null;
  },

  /** The owner's own customer with this phone number (E.164), if any. */
  async findOwnByPhone(phone: string): Promise<Customer | null> {
    const doc = await (await customersCollection()).findOne({ phone, ...OWN });
    return doc ? toCustomer(doc) : null;
  },

  /** Several customers in one query, for names in admin lists. Hidden shops' customers are left out. */
  async findMany(ids: string[]): Promise<Customer[]> {
    const valid = [...new Set(ids)].filter((id) => ObjectId.isValid(id));
    if (valid.length === 0) return [];
    const docs = await (
      await customersCollection()
    )
      .find({ _id: { $in: valid.map((id) => new ObjectId(id)) }, ...ownerOnlyFilter() })
      .toArray();
    return docs.map(toCustomer);
  },

  /** Ids of the customers a search matches (name, phone, email, car or plate), for filtering other lists. */
  async idsMatching(q: string, limit = 500): Promise<string[]> {
    const docs = await (
      await customersCollection()
    )
      .find(toQuery({ q }), { projection: { _id: 1 } })
      .limit(limit)
      .toArray();
    return docs.map((doc) => doc._id.toHexString());
  },

  /** Throws MongoDB's duplicate key error when the phone number is already a customer. */
  async create(
    input: CustomerDetails & { vehicles?: Array<Omit<CustomerVehicle, 'id'>>; leadId?: string; vendorId?: string },
  ) {
    const now = new Date();
    const { vehicles = [], vendorId, ...rest } = input;
    const result = await (
      await customersCollection()
    ).insertOne({
      ...rest,
      ...(vendorId && { vendorId: new ObjectId(vendorId) }),
      vehicles: vehicles.map((vehicle) => ({ id: randomUUID(), ...vehicle })),
      notes: [],
      createdAt: now,
      updatedAt: now,
    });
    return { id: result.insertedId.toHexString() };
  },

  updateDetails: ({ email, ...details }: CustomerDetails, id: string) =>
    updateOne(id, {
      $set: { ...details, ...(email && { email }), ...touch() },
      ...(!email && { $unset: { email: '' } }),
    }),

  /**
   * Adds a vehicle and returns its id; null when the customer is not one of the owner's own, or
   * already has the maximum of vehicles.
   */
  async addVehicle(id: string, vehicle: Omit<CustomerVehicle, 'id'>): Promise<string | null> {
    if (!ObjectId.isValid(id)) return null;
    const vehicleId = randomUUID();
    const result = await (
      await customersCollection()
    ).updateOne(
      { _id: new ObjectId(id), ...OWN, ...hasRoomForVehicle },
      { $push: { vehicles: { id: vehicleId, ...vehicle } }, $set: touch() },
    );
    return result.matchedCount === 1 ? vehicleId : null;
  },

  removeVehicle: (id: string, vehicleId: string) =>
    updateOne(id, { $pull: { vehicles: { id: vehicleId } }, $set: touch() }),

  addNote: (id: string, note: { text: string; authorName: string }) =>
    updateOne(id, { $push: { notes: { id: randomUUID(), at: new Date(), ...note } }, $set: touch() }),

  markContacted: (id: string) => updateOne(id, { $set: { lastContactedAt: new Date(), ...touch() } }),

  async stats(): Promise<{ total: number; optedIn: number; due: number }> {
    const collection = await customersCollection();
    const [total, optedIn, due] = await Promise.all([
      collection.countDocuments(toQuery({})),
      collection.countDocuments(toQuery({ segment: 'opted-in' })),
      collection.countDocuments(toQuery({ segment: 'due' })),
    ]);
    return { total, optedIn, due };
  },

  /** Every tag in use, for the list filter. */
  async tags(): Promise<string[]> {
    return ((await (await customersCollection()).distinct('tags', ownerOnlyFilter())) as string[]).sort();
  },

  // ------------------------------------------------------------------ vendor portal
  // Every vendor query carries the shop id from the session in its filter, so another shop's
  // customer is simply not found. Never load by id and compare afterwards.

  /** The customer, only if it belongs to this vendor. */
  async findByIdForVendor(id: string, vendorId: string): Promise<Customer | null> {
    if (!ObjectId.isValid(id) || !ObjectId.isValid(vendorId)) return null;
    const doc = await (
      await customersCollection()
    ).findOne({ _id: new ObjectId(id), vendorId: new ObjectId(vendorId) });
    return doc ? toCustomer(doc) : null;
  },

  /** Several customers in one query, keeping only those of this vendor. */
  async findManyForVendor(ids: string[], vendorId: string): Promise<Customer[]> {
    const valid = [...new Set(ids)].filter((id) => ObjectId.isValid(id));
    if (valid.length === 0 || !ObjectId.isValid(vendorId)) return [];
    const docs = await (
      await customersCollection()
    )
      .find({ _id: { $in: valid.map((id) => new ObjectId(id)) }, vendorId: new ObjectId(vendorId) })
      .toArray();
    return docs.map(toCustomer);
  },

  /** False when the customer does not exist, belongs to another vendor or has the maximum of vehicles. */
  async addVehicleForVendor(id: string, vendorId: string, vehicle: Omit<CustomerVehicle, 'id'>): Promise<boolean> {
    if (!ObjectId.isValid(id) || !ObjectId.isValid(vendorId)) return false;
    const result = await (
      await customersCollection()
    ).updateOne(
      { _id: new ObjectId(id), vendorId: new ObjectId(vendorId), ...hasRoomForVehicle },
      { $push: { vehicles: { id: randomUUID(), ...vehicle } }, $set: touch() },
    );
    return result.matchedCount === 1;
  },

  /** Customers that belong to a specific vendor. */
  async listForVendor(vendorId: string, { skip, limit }: { skip: number; limit: number }) {
    if (!ObjectId.isValid(vendorId)) return { items: [] as Customer[], total: 0 };
    const collection = await customersCollection();
    const query = { vendorId: new ObjectId(vendorId) };
    const [docs, total] = await Promise.all([
      collection.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
      collection.countDocuments(query),
    ]);
    return { items: docs.map(toCustomer), total };
  },

  async findByPhoneForVendor(phone: string, vendorId: string): Promise<Customer | null> {
    if (!ObjectId.isValid(vendorId)) return null;
    const doc = await (await customersCollection()).findOne({ phone, vendorId: new ObjectId(vendorId) });
    return doc ? toCustomer(doc) : null;
  },
};
