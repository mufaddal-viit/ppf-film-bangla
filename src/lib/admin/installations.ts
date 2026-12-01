import 'server-only';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { auditRepository } from '@/lib/db/repositories/audit.repository';
import type { Session } from '@/lib/auth/session';
import { customerRepository, MAX_VEHICLES } from '@/lib/db/repositories/customer.repository';
import { isDuplicateKeyError } from '@/lib/db/repositories/user.repository';
import { installationRepository } from '@/lib/db/repositories/installation.repository';
import { productRepository } from '@/lib/db/repositories/product.repository';
import { rollRepository } from '@/lib/db/repositories/roll.repository';
import { isHiddenVendorRow } from '@/lib/features';
import { logger } from '@/lib/logger';
import { pdfText } from '@/lib/pdf/text';
import { isStorageConfigured, storage } from '@/lib/storage/r2';
import {
  newPhotoKey,
  photoUploadAllowed,
  PhotoError,
  processVehiclePhoto,
  thumbKey,
} from '@/lib/storage/vehicle-photo';
import { optionalVehicleShape, requireMakeAndModel, toVehicle, vehicleShape } from '@/lib/validation/vehicle';
import { VENDOR_ROUTES } from '@/lib/vendor/constants';
import {
  cardNotesSchema,
  hiddenTagSchema,
  INSTALLED_AT_MAX_AGE_DAYS,
  installedAtSchema,
  lotNumberSchema,
  warrantyExpiry,
} from '@/lib/warranty/rules';
import { ActionError, adminAction } from './action';
import { detailsSchema } from './customers';
import { ADMIN_ROUTES, ROLL_LIMITS } from './constants';

const idSchema = z.string().regex(/^[0-9a-f]{24}$/);

/** A file input left empty still sends an empty file; that means "no photo". */
const optionalPhoto = z
  .instanceof(File)
  .optional()
  .transform((file) => (file && file.size > 0 ? file : undefined));

/**
 * Checks, re-encodes and uploads a vehicle photo; returns its storage key. Every failure becomes a
 * message for the form. Upload only after the other checks pass, so a refused form stores nothing.
 */
async function storeVehiclePhoto(file: File, userId: string): Promise<string> {
  if (!isStorageConfigured()) throw new ActionError('Photo storage is not set up, so photos cannot be added yet.');
  if (!(await photoUploadAllowed(userId))) {
    logger.warn('vehicle_photo.rate_limited', { userId });
    throw new ActionError('Too many photos uploaded in a short time. Wait a few minutes and try again.');
  }
  let jpegs: { photo: Uint8Array; thumb: Uint8Array };
  try {
    jpegs = await processVehiclePhoto(file);
  } catch (error) {
    if (error instanceof PhotoError) throw new ActionError(error.message);
    throw error;
  }
  const key = newPhotoKey();
  try {
    await storage.put(key, jpegs.photo, 'image/jpeg');
    await storage.put(thumbKey(key), jpegs.thumb, 'image/jpeg');
  } catch (error) {
    logger.error('vehicle_photo.upload_failed', {}, error);
    await deleteStoredPhoto(key);
    throw new ActionError('The photo could not be saved. Try again.');
  }
  return key;
}

/** Best effort: a file left behind costs a little storage, never a broken page. */
async function deleteStoredPhoto(key: string | undefined) {
  if (!key) return;
  try {
    await Promise.all([storage.delete(key), storage.delete(thumbKey(key))]);
  } catch (error) {
    logger.warn('vehicle_photo.delete_failed', { key }, error);
  }
}

function refreshPaths({ vendorId, customerId }: { vendorId?: string; customerId: string }) {
  revalidatePath(ADMIN_ROUTES.installations);
  revalidatePath(`${ADMIN_ROUTES.customers}/${customerId}`);
  if (!vendorId) return;
  revalidatePath(ADMIN_ROUTES.stock);
  revalidatePath(`${ADMIN_ROUTES.vendors}/${vendorId}`);
  revalidatePath(VENDOR_ROUTES.dashboard);
  revalidatePath(VENDOR_ROUTES.stock);
  revalidatePath(VENDOR_ROUTES.installations);
}

/** The sale itself: shared by "Record a sale" and "Customer + sale". */
const saleFields = {
  productId: idSchema,
  installer: pdfText(z.string().trim().min(2, 'Enter who fitted the film.').max(100)),
  area: pdfText(z.string().trim().min(1, 'Describe the area covered.').max(200)),
  metresUsed: z.coerce
    .number('Enter the metres of film used.')
    .min(ROLL_LIMITS.lengthM.min, `At least ${ROLL_LIMITS.lengthM.min} m.`)
    .max(ROLL_LIMITS.lengthM.max, `At most ${ROLL_LIMITS.lengthM.max} m.`),
  lotNumber: z.union([z.literal(''), lotNumberSchema]),
  installedAt: installedAtSchema(INSTALLED_AT_MAX_AGE_DAYS.owner),
  hiddenTag: hiddenTagSchema.optional(),
  notes: cardNotesSchema.optional(),
  photo: optionalPhoto,
};
type SaleInput = z.output<z.ZodObject<typeof saleFields>>;

/** The vehicle list's "+ Add a new vehicle" choice: the car is added with the sale. */
export const NEW_VEHICLE = 'new';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const saleFormSchema = z
  .object({
    customerId: idSchema,
    vehicleId: z.string().refine((v) => v === NEW_VEHICLE || UUID.test(v), 'Pick a vehicle.'),
    ...saleFields,
    ...optionalVehicleShape,
  })
  .superRefine((input, ctx) => {
    if (input.vehicleId === NEW_VEHICLE) requireMakeAndModel(input, ctx);
  });

/** A new customer, their car and the sale, from one form. */
export const customerSaleFormSchema = detailsSchema.extend({ ...vehicleShape, ...saleFields });

async function productOnSale(productId: string) {
  const product = await productRepository.findById(productId);
  if (!product) throw new ActionError('That product no longer exists.');
  if (!product.active) throw new ActionError(`${product.name} is retired. Put it back on sale first.`);
  return product;
}

type Product = Awaited<ReturnType<typeof productOnSale>>;
type SaleVehicle = { id: string; make: string; model: string };

/**
 * Issues the warranty: records the installation and the audit entry, then opens the sale. The
 * photo is already stored; if the installation cannot be saved it is deleted again.
 */
async function issueSale(
  session: Session,
  customerId: string,
  vehicle: SaleVehicle,
  product: Product,
  input: SaleInput,
  vehiclePhotoKey: string | undefined,
): Promise<never> {
  let created: { id: string; warrantyNumber: string };
  try {
    created = await installationRepository.create({
      customerId,
      vehicleId: vehicle.id,
      productId: product.id,
      installer: input.installer,
      area: input.area,
      metresUsed: input.metresUsed,
      ...(input.lotNumber && { lotNumber: input.lotNumber }),
      installedAt: input.installedAt,
      warrantyExpiresAt: warrantyExpiry(input.installedAt, product.warrantyYears),
      ...(input.hiddenTag && { hiddenTag: input.hiddenTag }),
      ...(input.notes && { notes: input.notes }),
      ...(vehiclePhotoKey && { vehiclePhotoKey }),
    });
  } catch (error) {
    await deleteStoredPhoto(vehiclePhotoKey);
    throw error;
  }

  await auditRepository.record(
    session,
    'installation.recorded',
    created.warrantyNumber,
    `${product.name} on ${vehicle.make} ${vehicle.model}, customer ${customerId}`,
  );
  refreshPaths({ customerId });
  revalidatePath(ADMIN_ROUTES.customers);
  redirect(`${ADMIN_ROUTES.installations}/${created.id}`);
}

/**
 * Records a sale of the owner straight to a car owner and issues its warranty. Owner and staff.
 * Only the owner's own customers (no shop) can be sold to; the shop and roll are left empty.
 * With "+ Add a new vehicle" the car is added to the customer as part of the sale.
 */
export const recordSale = adminAction({
  name: 'installation.record_sale',
  schema: saleFormSchema,
  async handler(input, session) {
    // The "no shop" rule is part of the query, so a vendor's client is simply not found.
    const customer = await customerRepository.findOwnById(input.customerId);
    if (!customer) throw new ActionError('That customer no longer exists.');
    const existing = customer.vehicles.find((v) => v.id === input.vehicleId);
    if (input.vehicleId !== NEW_VEHICLE && !existing) {
      throw new ActionError('That vehicle is no longer on this customer.');
    }
    if (!existing && customer.vehicles.length >= MAX_VEHICLES) {
      throw new ActionError(`A customer can have at most ${MAX_VEHICLES} vehicles.`);
    }
    const product = await productOnSale(input.productId);

    const vehiclePhotoKey = input.photo && (await storeVehiclePhoto(input.photo, session.userId));
    let vehicle: SaleVehicle | undefined = existing;
    if (!vehicle) {
      const car = toVehicle(input);
      const id = await customerRepository.addVehicle(customer.id, car);
      if (!id) {
        await deleteStoredPhoto(vehiclePhotoKey);
        throw new ActionError(`A customer can have at most ${MAX_VEHICLES} vehicles.`);
      }
      vehicle = { id, ...car };
      await auditRepository.record(session, 'customer.vehicle_added', customer.id, `${car.make} ${car.model}`);
    }
    return issueSale(session, customer.id, vehicle, product, input, vehiclePhotoKey);
  },
});

/**
 * "Customer + sale": adds a new customer with their car and records the sale, in one step. Owner
 * and staff. A phone number that is already a customer creates nothing: the message names who has
 * it, so the sale is recorded on that customer instead of a duplicate.
 */
export const recordSaleForNewCustomer = adminAction({
  name: 'installation.record_sale_new_customer',
  schema: customerSaleFormSchema,
  async handler(input, session) {
    const product = await productOnSale(input.productId);
    const taken = await customerRepository.findOwnByPhone(input.phone);
    if (taken) {
      throw new ActionError(
        `${taken.name} already has the phone number ${input.phone}. Nothing was saved: find them under Customers and use "Record sale" on their row.`,
      );
    }

    const vehiclePhotoKey = input.photo && (await storeVehiclePhoto(input.photo, session.userId));
    const car = toVehicle(input);
    let customerId: string;
    try {
      ({ id: customerId } = await customerRepository.create({
        name: input.name,
        phone: input.phone,
        tags: input.tags,
        marketingOptIn: input.marketingOptIn,
        ...(input.email && { email: input.email }),
        vehicles: [car],
      }));
    } catch (error) {
      await deleteStoredPhoto(vehiclePhotoKey);
      // Someone else added the same number a moment ago.
      if (isDuplicateKeyError(error)) throw new ActionError('A customer with that phone number already exists.');
      throw error;
    }
    await auditRepository.record(session, 'customer.created', customerId);

    const vehicleId = (await customerRepository.findOwnById(customerId))?.vehicles[0]?.id;
    if (!vehicleId) {
      await deleteStoredPhoto(vehiclePhotoKey);
      throw new ActionError('The customer was added, but the sale could not be recorded. Record it from their page.');
    }
    return issueSale(session, customerId, { id: vehicleId, ...car }, product, input, vehiclePhotoKey);
  },
});

/** Void an installation; a vendor installation gets its metres back on the roll. Owner only. */
export const voidInstallation = adminAction({
  name: 'installation.void',
  role: 'owner',
  schema: z.object({
    id: idSchema,
    reason: z.string().trim().min(1, 'Give a reason for voiding.').max(500),
  }),
  async handler({ id, reason }, session) {
    const existing = await installationRepository.findById(id);
    if (!existing || isHiddenVendorRow(existing)) throw new ActionError('That installation does not exist.');

    const installation = await installationRepository.void(id, reason);
    if (!installation) throw new ActionError('That installation has already been voided or does not exist.');

    // An owner sale used no roll; for a vendor installation the roll may since have been removed.
    const restored = await rollRepository.restoreMetres(installation.rollId, installation.metresUsed);

    await auditRepository.record(session, 'installation.voided', installation.warrantyNumber, reason);

    refreshPaths(installation);
    return restored
      ? `Installation ${installation.warrantyNumber} voided and ${installation.metresUsed} m restored to the roll.`
      : `Installation ${installation.warrantyNumber} voided.`;
  },
});

/** Adds or replaces the vehicle photo of an installation. Owner and staff; not on a voided one. */
export const setInstallationPhoto = adminAction({
  name: 'installation.set_photo',
  schema: z.object({ id: idSchema, photo: optionalPhoto }),
  async handler({ id, photo }, session) {
    if (!photo) throw new ActionError('Choose a photo first.');
    const existing = await installationRepository.findById(id);
    if (!existing || isHiddenVendorRow(existing)) throw new ActionError('That installation does not exist.');
    if (existing.voidedAt) throw new ActionError('This installation is voided.');

    const key = await storeVehiclePhoto(photo, session.userId);
    const previous = await installationRepository.setVehiclePhoto(id, key);
    if (previous === null) {
      await deleteStoredPhoto(key);
      throw new ActionError('This installation is voided.');
    }
    await deleteStoredPhoto(previous);

    await auditRepository.record(session, 'installation.photo_set', existing.warrantyNumber);
    revalidatePath(`${ADMIN_ROUTES.installations}/${id}`);
    return 'Photo saved. The warranty card now shows it.';
  },
});

/** Removes the vehicle photo of an installation. Owner and staff; not on a voided one. */
export const removeInstallationPhoto = adminAction({
  name: 'installation.remove_photo',
  schema: z.object({ id: idSchema }),
  async handler({ id }, session) {
    const existing = await installationRepository.findById(id);
    if (!existing || isHiddenVendorRow(existing)) throw new ActionError('That installation does not exist.');

    const previous = await installationRepository.setVehiclePhoto(id);
    if (previous === null) throw new ActionError('This installation is voided.');
    await deleteStoredPhoto(previous);

    await auditRepository.record(session, 'installation.photo_removed', existing.warrantyNumber);
    revalidatePath(`${ADMIN_ROUTES.installations}/${id}`);
    return 'Photo removed.';
  },
});
