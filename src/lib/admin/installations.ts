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
import { pdfText } from '@/lib/pdf/text';
import { VENDOR_ROUTES } from '@/lib/vendor/constants';
import { INSTALLED_AT_MAX_AGE_DAYS, installedAtSchema, lotNumberSchema, warrantyExpiry } from '@/lib/warranty/rules';
import { ActionError, adminAction } from './action';
import { ADMIN_ROUTES, ROLL_LIMITS } from './constants';

const idSchema = z.string().regex(/^[0-9a-f]{24}$/);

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

    const { warrantyNumber, id } = await installationRepository.create({
      customerId: customer.id,
      vehicleId: vehicle.id,
      productId: product.id,
      installer: input.installer,
      area: input.area,
      metresUsed: input.metresUsed,
      ...(input.lotNumber && { lotNumber: input.lotNumber }),
      installedAt: input.installedAt,
      warrantyExpiresAt: warrantyExpiry(input.installedAt, product.warrantyYears),
    });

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
