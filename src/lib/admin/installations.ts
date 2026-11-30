import 'server-only';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { auditRepository } from '@/lib/db/repositories/audit.repository';
import { customerRepository } from '@/lib/db/repositories/customer.repository';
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

export const saleFormSchema = z.object({
  customerId: idSchema,
  vehicleId: z.uuid('Pick a vehicle.'),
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
});

/**
 * Records a sale of the owner straight to a car owner and issues its warranty. Owner and staff.
 * Only the owner's own customers (no shop) can be sold to; the shop and roll are left empty.
 */
export const recordSale = adminAction({
  name: 'installation.record_sale',
  schema: saleFormSchema,
  async handler(input, session) {
    // The "no shop" rule is part of the query, so a vendor's client is simply not found.
    const customer = await customerRepository.findOwnById(input.customerId);
    if (!customer) throw new ActionError('That customer no longer exists.');
    const vehicle = customer.vehicles.find((v) => v.id === input.vehicleId);
    if (!vehicle) throw new ActionError('That vehicle is no longer on this customer.');

    const product = await productRepository.findById(input.productId);
    if (!product) throw new ActionError('That product no longer exists.');
    if (!product.active) throw new ActionError(`${product.name} is retired. Put it back on sale first.`);

    const vehiclePhotoKey = input.photo && (await storeVehiclePhoto(input.photo, session.userId));
    let created: { id: string; warrantyNumber: string };
    try {
      created = await installationRepository.create({
        customerId: customer.id,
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
    const { warrantyNumber, id } = created;

    await auditRepository.record(
      session,
      'installation.recorded',
      warrantyNumber,
      `${product.name} on ${vehicle.make} ${vehicle.model}, customer ${customer.id}`,
    );
    refreshPaths({ customerId: customer.id });
    redirect(`${ADMIN_ROUTES.installations}/${id}`);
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
