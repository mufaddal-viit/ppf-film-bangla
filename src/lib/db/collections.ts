import 'server-only';
import { isDeepStrictEqual } from 'node:util';
import {
  MongoServerError,
  type Collection,
  type Db,
  type Document,
  type IndexDescription,
  type ObjectId,
} from 'mongodb';
import { LEAD_STATUSES, type LeadStatus, type PostStatus, type UserRole } from '@/lib/admin/constants';
import type { LeadType } from '@/lib/config/schema';
import { getDb } from './client';

export type LeadNote = { id: string; text: string; authorName: string; at: Date };

export type LeadDocument = {
  _id?: ObjectId;
  type: LeadType;
  status: LeadStatus;
  name: string;
  phone: string; // E.164
  email?: string;
  vehicle?: { make?: string; model?: string; year?: number };
  service?: string; // catalog slug
  preferredTime?: string;
  message?: string;
  locale: string;
  sourcePage: string;
  landingPage?: string;
  referrer?: string;
  utm?: { source?: string; medium?: string; campaign?: string; term?: string; content?: string };
  consent: { given: true; at: Date; policyVersion: string };
  /** Staff notes, oldest first. Added from the admin panel. */
  notes?: LeadNote[];
  followUpAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

/** Admin panel user. Emails are stored lowercase. */
export type UserDocument = {
  _id?: ObjectId;
  email: string;
  name: string;
  role: UserRole;
  passwordHash: string;
  active: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

/** Which sign-in a session belongs to. Admin sessions predate the field and are stored without it. */
export type SessionScope = 'admin' | 'vendor';

/** sessionToken holds the SHA-256 of the cookie value, so a database leak cannot be replayed. */
type SessionDocument = {
  _id?: ObjectId;
  sessionToken: string;
  userId: ObjectId;
  scope?: Exclude<SessionScope, 'admin'>;
  expires: Date;
  createdAt: Date;
};

export type AuditDocument = {
  _id?: ObjectId;
  at: Date;
  actorId: string;
  actorEmail: string;
  /** Dotted event name, e.g. "lead.status_changed". */
  action: string;
  target?: string;
  detail?: string;
};

export type PostTranslation = {
  title: string;
  excerpt: string;
  /** Markdown subset, see src/lib/blog/markdown.ts. */
  body: string;
  seoTitle?: string;
  seoDescription?: string;
};

/** Blog post. A post shows in a language only when it has that translation. */
export type PostDocument = {
  _id?: ObjectId;
  slug: string;
  status: PostStatus;
  /** A date in the future schedules the post. */
  publishedAt?: Date;
  author: string;
  /** Site image path, one of BLOG_COVERS. */
  cover?: string;
  tags: string[];
  translations: { en: PostTranslation; ar?: PostTranslation };
  createdAt: Date;
  updatedAt: Date;
};

export type CustomerVehicle = {
  id: string;
  make: string;
  model: string;
  year?: number;
  /** e.g. "GXR". */
  trim?: string;
  /** 17-character vehicle identification number, uppercase. */
  vin?: string;
  plate?: string;
};

/** A person who has bought from the business. Phones are E.164 and unique per shop (or among the owner's own). */
export type CustomerDocument = {
  _id?: ObjectId;
  name: string;
  phone: string;
  email?: string;
  vehicles: CustomerVehicle[];
  tags: string[];
  /** True only when the customer agreed to receive offers. */
  marketingOptIn: boolean;
  notes: LeadNote[];
  /** The enquiry this customer was created from, if any. */
  leadId?: string;
  /** When set, the customer belongs to this vendor and is only visible in their portal. */
  vendorId?: ObjectId;
  lastContactedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

/** A film the business sells. The warranty length here sets the coverage period on a warranty card. */
export type ProductDocument = {
  _id?: ObjectId;
  name: string;
  /** Lowercase name, unique, so "Apex" and "apex" cannot both exist. */
  nameKey: string;
  finish: string;
  warrantyYears: number;
  description?: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
};

/** An installation shop. Its people sign in to the vendor portal with portal users. */
export type VendorDocument = {
  _id?: ObjectId;
  shopName: string;
  contactName: string;
  email: string;
  phone: string; // E.164
  address: string;
  /** People who fit film at this shop; one is named on each warranty card. */
  installers: string[];
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
};

/** A sign-in for the vendor portal. Kept apart from admin users so a vendor can never hold an admin role. */
export type PortalUserDocument = {
  _id?: ObjectId;
  kind: 'vendor';
  vendorId: ObjectId;
  email: string;
  name: string;
  passwordHash: string;
  active: boolean;
  /** True until the person replaces the temporary password they were given. */
  mustChangePassword: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

/** One roll of film allocated to a vendor. Installations use it up; a warranty names its LOT number. */
export type RollDocument = {
  _id?: ObjectId;
  vendorId: ObjectId;
  productId: ObjectId;
  lotNumber: string;
  /** Uppercase LOT number, unique, so the same roll cannot be allocated twice. */
  lotKey: string;
  widthCm: number;
  lengthM: number;
  /** Metres already fitted. Never more than lengthM. */
  usedM: number;
  createdAt: Date;
  updatedAt: Date;
};

/**
 * A completed installation: film fitted to a vehicle, with its warranty. Either a sale of the owner
 * (no vendorId, no rollId) or, in the pro version, one recorded by a vendor from one of its rolls.
 */
export type InstallationDocument = {
  _id?: ObjectId;
  /** Human-readable warranty number, e.g. "PPF-2026-00001". Unique. */
  warrantyNumber: string;
  customerId: ObjectId;
  /** The vehicle id from the customer's vehicles array. */
  vehicleId: string;
  /** The shop that recorded it. Absent on the owner's own sales. */
  vendorId?: ObjectId;
  /** The vendor roll the film came from. Absent on the owner's own sales. */
  rollId?: ObjectId;
  /** LOT number of the film, typed in on an owner sale. On a vendor installation it comes from the roll. */
  lotNumber?: string;
  productId: ObjectId;
  /** Name of the installer (on a vendor installation, one of vendor.installers[]). */
  installer: string;
  /** Free-text description of the area covered, e.g. "Full front + hood". */
  area: string;
  /** Metres of film used. On a vendor installation, deducted from the roll's usedM. */
  metresUsed: number;
  /** Warranty coverage start. */
  installedAt: Date;
  /** Warranty expiry, computed as installedAt + product.warrantyYears. */
  warrantyExpiresAt: Date;
  /** Number of the hidden tag placed on the vehicle, printed on the warranty card. */
  hiddenTag?: string;
  /** Free-text notes printed on the warranty card. */
  notes?: string;
  /** R2 key of the vehicle photo (vehicle-photos/{uuid}.jpg). */
  vehiclePhotoKey?: string;
  /** R2 key of the last generated warranty card; its name holds the fingerprint of what it prints. */
  cardPdfKey?: string;
  /** Set when an owner voids this installation. */
  voidedAt?: Date;
  voidReason?: string;
  createdAt: Date;
};

export type InvoiceLineItem = {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
};

export const INVOICE_STATUSES = ['draft', 'issued', 'paid', 'cancelled'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

/**
 * Allowed status changes. A draft can be edited; issuing gives it its number and freezes who it is
 * billed to; a paid invoice is final. Enforced in the update filter, so two clicks cannot race past it.
 */
export const INVOICE_TRANSITIONS = {
  issued: ['draft'],
  paid: ['issued'],
  cancelled: ['draft', 'issued'],
} as const satisfies Partial<Record<InvoiceStatus, readonly InvoiceStatus[]>>;

/** Who the invoice is made out to, copied from the customer when it is issued. */
export type InvoiceBilledTo = { name: string; phone: string; email?: string };

/** An invoice for one or more installations. */
export type InvoiceDocument = {
  _id?: ObjectId;
  /**
   * Human-readable number, e.g. "INV-2026-00001", given when the invoice is issued, so issued
   * invoices are numbered without gaps from discarded drafts. Unique; absent on drafts.
   */
  invoiceNumber?: string;
  customerId: ObjectId;
  /** The shop of the installation. Absent when the owner bills their own sale. */
  vendorId?: ObjectId;
  /** The installations covered by this invoice. */
  installationIds: ObjectId[];
  lineItems: InvoiceLineItem[];
  subtotal: number;
  vatRate: number;
  vatAmount: number;
  total: number;
  currency: string;
  status: InvoiceStatus;
  notes?: string;
  /** Set when issued; the PDF prints this, so renaming the customer later does not rewrite it. */
  billedTo?: InvoiceBilledTo;
  issuedAt?: Date;
  paidAt?: Date;
  cancelledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

/** Atomic counter for sequential numbers (warranty numbers, invoice numbers). */
export type CounterDocument = {
  _id: string;
  seq: number;
};

const COLLECTIONS = {
  leads: 'leads',
  products: 'products',
  vendors: 'vendors',
  rolls: 'rolls',
  portalUsers: 'portalUsers',
  posts: 'posts',
  customers: 'customers',
  users: 'users',
  sessions: 'sessions',
  auditLog: 'auditLog',
  installations: 'installations',
  invoices: 'invoices',
  counters: 'counters',
  // Reserved: OAuth accounts and emailed tokens (password reset links).
  accounts: 'accounts',
  verificationTokens: 'verificationTokens',
} as const;

export async function leadsCollection() {
  return (await getDb()).collection<LeadDocument>(COLLECTIONS.leads);
}

export async function usersCollection() {
  return (await getDb()).collection<UserDocument>(COLLECTIONS.users);
}

export async function sessionsCollection() {
  return (await getDb()).collection<SessionDocument>(COLLECTIONS.sessions);
}

export async function auditCollection() {
  return (await getDb()).collection<AuditDocument>(COLLECTIONS.auditLog);
}

export async function postsCollection() {
  return (await getDb()).collection<PostDocument>(COLLECTIONS.posts);
}

export async function customersCollection() {
  return (await getDb()).collection<CustomerDocument>(COLLECTIONS.customers);
}

export async function productsCollection() {
  return (await getDb()).collection<ProductDocument>(COLLECTIONS.products);
}

export async function vendorsCollection() {
  return (await getDb()).collection<VendorDocument>(COLLECTIONS.vendors);
}

export async function rollsCollection() {
  return (await getDb()).collection<RollDocument>(COLLECTIONS.rolls);
}

export async function portalUsersCollection() {
  return (await getDb()).collection<PortalUserDocument>(COLLECTIONS.portalUsers);
}

export async function installationsCollection() {
  return (await getDb()).collection<InstallationDocument>(COLLECTIONS.installations);
}

export async function invoicesCollection() {
  return (await getDb()).collection<InvoiceDocument>(COLLECTIONS.invoices);
}

export async function countersCollection() {
  return (await getDb()).collection<CounterDocument>(COLLECTIONS.counters);
}

/** Database-level guard in addition to Zod: required fields, types and length caps. */
const leadValidator: Document = {
  $jsonSchema: {
    bsonType: 'object',
    required: ['type', 'status', 'name', 'phone', 'locale', 'sourcePage', 'consent', 'createdAt', 'updatedAt'],
    properties: {
      type: { enum: ['quote', 'contact', 'callback'] },
      status: { enum: [...LEAD_STATUSES] },
      name: { bsonType: 'string', maxLength: 100 },
      phone: { bsonType: 'string', pattern: '^\\+[1-9]\\d{6,14}$' },
      email: { bsonType: 'string', maxLength: 254 },
      service: { bsonType: 'string', maxLength: 64 },
      preferredTime: { bsonType: 'string', maxLength: 100 },
      message: { bsonType: 'string', maxLength: 2000 },
      locale: { bsonType: 'string', maxLength: 8 },
      sourcePage: { bsonType: 'string', maxLength: 500 },
      consent: {
        bsonType: 'object',
        required: ['given', 'at', 'policyVersion'],
        properties: { given: { enum: [true] }, at: { bsonType: 'date' }, policyVersion: { bsonType: 'string' } },
      },
      createdAt: { bsonType: 'date' },
      updatedAt: { bsonType: 'date' },
    },
  },
};

const INDEXES: Record<string, IndexDescription[]> = {
  [COLLECTIONS.leads]: [
    { key: { createdAt: -1 } },
    { key: { status: 1, createdAt: -1 } },
    { key: { phone: 1 } },
    { key: { followUpAt: 1 }, sparse: true },
  ],
  [COLLECTIONS.auditLog]: [{ key: { at: -1 } }],
  [COLLECTIONS.posts]: [{ key: { slug: 1 }, unique: true }, { key: { status: 1, publishedAt: -1 } }],
  [COLLECTIONS.customers]: [
    // One phone number per shop; the owner's own customers (no shop) count as one shop.
    { key: { phone: 1, vendorId: 1 }, unique: true },
    { key: { createdAt: -1 } },
    { key: { vendorId: 1, createdAt: -1 }, sparse: true },
  ],
  [COLLECTIONS.users]: [{ key: { email: 1 }, unique: true, sparse: true }],
  [COLLECTIONS.products]: [{ key: { nameKey: 1 }, unique: true }],
  [COLLECTIONS.vendors]: [{ key: { createdAt: -1 } }],
  [COLLECTIONS.rolls]: [{ key: { lotKey: 1 }, unique: true }, { key: { vendorId: 1, createdAt: -1 } }],
  [COLLECTIONS.portalUsers]: [{ key: { email: 1 }, unique: true }, { key: { vendorId: 1 } }],
  [COLLECTIONS.installations]: [
    { key: { warrantyNumber: 1 }, unique: true },
    { key: { vendorId: 1, createdAt: -1 } },
    { key: { customerId: 1, createdAt: -1 } },
    { key: { rollId: 1 } },
    { key: { createdAt: -1 } },
  ],
  [COLLECTIONS.invoices]: [
    // Drafts have no number yet, so only invoices that have one are kept unique.
    { key: { invoiceNumber: 1 }, unique: true, partialFilterExpression: { invoiceNumber: { $type: 'string' } } },
    { key: { installationIds: 1 } },
    { key: { customerId: 1, createdAt: -1 } },
    { key: { vendorId: 1, createdAt: -1 } },
    { key: { status: 1, createdAt: -1 } },
    { key: { createdAt: -1 } },
  ],
  [COLLECTIONS.accounts]: [{ key: { provider: 1, providerAccountId: 1 }, unique: true }, { key: { userId: 1 } }],
  [COLLECTIONS.sessions]: [
    { key: { sessionToken: 1 }, unique: true },
    { key: { expires: 1 }, expireAfterSeconds: 0 },
  ],
  [COLLECTIONS.verificationTokens]: [
    { key: { identifier: 1, token: 1 }, unique: true },
    { key: { expires: 1 }, expireAfterSeconds: 0 },
  ],
};

/** Idempotent: creates collections, validators and indexes. Run by scripts/db-setup.ts on deploy. */
export async function ensureSchema(db: Db): Promise<void> {
  const [leads] = await db.listCollections({ name: COLLECTIONS.leads }, { nameOnly: false }).toArray();
  if (!leads) await db.createCollection(COLLECTIONS.leads, { validator: leadValidator });
  else if (!isDeepStrictEqual(leads.options?.validator, leadValidator)) {
    // collMod needs dbAdmin, which a plain readWrite Atlas user lacks. Don't fail the deploy over it.
    try {
      await db.command({ collMod: COLLECTIONS.leads, validator: leadValidator });
    } catch (error) {
      if (!(error instanceof MongoServerError) || !/not allowed|not authorized/i.test(error.message)) throw error;
      console.warn(
        `WARNING: the ${COLLECTIONS.leads} validator is out of date and this database user cannot update it ` +
          '(collMod needs the dbAdmin role). Grant it and re-run `pnpm db:setup`.',
      );
    }
  }

  for (const [name, indexes] of Object.entries(INDEXES)) {
    const collection = db.collection(name);
    await dropChangedIndexes(collection, indexes);
    await collection.createIndexes(indexes);
  }
  // Only after the replacements exist, so a rule like "one phone per shop" is never off in between.
  for (const [name, indexNames] of Object.entries(OBSOLETE_INDEXES)) {
    const existing = await listIndexNames(db, name);
    for (const indexName of indexNames) {
      if (existing.has(indexName)) {
        await db.collection(name).dropIndex(indexName);
        console.log(`Dropped obsolete index ${name}.${indexName}.`);
      }
    }
  }
}

/** Indexes replaced by another one with different keys. Dropped once their replacement is built. */
const OBSOLETE_INDEXES: Record<string, string[]> = {
  // Phones were unique across every shop, which told one shop about another's clients.
  [COLLECTIONS.customers]: ['phone_1'],
};

async function listIndexNames(db: Db, collection: string): Promise<Set<string>> {
  const [exists] = await db.listCollections({ name: collection }, { nameOnly: true }).toArray();
  if (!exists) return new Set();
  return new Set((await db.collection(collection).indexes()).map((index) => String(index.name)));
}

/**
 * MongoDB refuses to create an index under an existing name with other options. When an index
 * definition here changed its unique or partial options (same keys), the old one is dropped first.
 */
async function dropChangedIndexes(collection: Collection, wanted: IndexDescription[]): Promise<void> {
  const [exists] = await collection.db
    .listCollections({ name: collection.collectionName }, { nameOnly: true })
    .toArray();
  if (!exists) return;
  const existing = await collection.indexes();
  for (const index of wanted) {
    const name =
      index.name ??
      Object.entries(index.key)
        .map(([field, order]) => `${field}_${order}`)
        .join('_');
    const current = existing.find((candidate) => candidate.name === name);
    if (!current) continue;
    const same =
      Boolean(current.unique) === Boolean(index.unique) &&
      isDeepStrictEqual(current.partialFilterExpression ?? null, index.partialFilterExpression ?? null);
    if (!same) {
      await collection.dropIndex(name);
      console.log(`Rebuilding index ${collection.collectionName}.${name} with new options.`);
    }
  }
}
