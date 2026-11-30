import { Download } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { removeInstallationPhoto, setInstallationPhoto, voidInstallation } from '@/app/actions/admin';
import { AdminForm } from '@/components/admin/admin-form';
import { PhotoInput } from '@/components/admin/photo-input';
import { PhotoUnavailable } from '@/components/admin/photo-unavailable';
import { Field, PageHead, Panel, Pill } from '@/components/admin/ui';
import { ADMIN_ROUTES } from '@/lib/admin/constants';
import { adminDates, metres } from '@/lib/admin/format';
import { requireSession } from '@/lib/auth/session';
import { siteConfig } from '@/lib/config';
import { customerRepository } from '@/lib/db/repositories/customer.repository';
import { installationRepository } from '@/lib/db/repositories/installation.repository';
import { productRepository } from '@/lib/db/repositories/product.repository';
import { rollRepository } from '@/lib/db/repositories/roll.repository';
import { vendorRepository } from '@/lib/db/repositories/vendor.repository';
import { isHiddenVendorRow, isVendorPortalEnabled } from '@/lib/features';
import { isStorageConfigured } from '@/lib/storage/r2';
import { PHOTO_ACCEPT } from '@/lib/storage/vehicle-photo';

export const metadata: Metadata = { title: 'Installation' };

export default async function AdminInstallationPage({ params }: PageProps<'/admin/installations/[id]'>) {
  const session = await requireSession();
  const isOwner = session.role === 'owner';
  const { id } = await params;
  const installation = await installationRepository.findById(id);
  if (!installation || isHiddenVendorRow(installation)) notFound();
  const showShop = isVendorPortalEnabled();
  const storageReady = isStorageConfigured();

  const [customer, product, vendor, roll] = await Promise.all([
    customerRepository.findById(installation.customerId),
    productRepository.findById(installation.productId),
    vendorRepository.findById(installation.vendorId),
    rollRepository.findById(installation.rollId),
  ]);
  const format = adminDates(siteConfig.locale.timezone);

  const vehicle = customer?.vehicles.find((v) => v.id === installation.vehicleId);
  const now = new Date();
  const isVoided = !!installation.voidedAt;
  const isExpired = !isVoided && installation.warrantyExpiresAt < now;
  const tone = isVoided ? 'muted' : isExpired ? 'warning' : 'success';
  const statusLabel = isVoided ? 'Voided' : isExpired ? 'Expired' : 'Active';

  return (
    <>
      <Link href={ADMIN_ROUTES.installations} className="c-admin-back">
        All installations
      </Link>
      <PageHead title={installation.warrantyNumber} intro={`Recorded ${format.dateTime(installation.createdAt)}`}>
        <Pill tone={tone}>{statusLabel}</Pill>
        {!isVoided && (
          <>
            <a
              href={`${ADMIN_ROUTES.installations}/${installation.id}/pdf`}
              className="c-button inline-flex items-center gap-1"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Download className="h-4 w-4" aria-hidden="true" focusable="false" />
              PDF
            </a>
            {isOwner && (
              <Link
                href={`${ADMIN_ROUTES.invoicesNew}?installation=${installation.id}`}
                className="c-button"
                data-variant="primary"
              >
                Create invoice
              </Link>
            )}
          </>
        )}
      </PageHead>

      <div className="c-admin-columns" data-layout="detail">
        <div className="c-admin-stack">
          <Panel title="Warranty details">
            <dl className="c-admin-details">
              <div>
                <dt>Warranty number</dt>
                <dd>{installation.warrantyNumber}</dd>
              </div>
              <div>
                <dt>Customer</dt>
                <dd>
                  {customer ? (
                    <Link href={`${ADMIN_ROUTES.customers}/${customer.id}`} className="c-admin-more">
                      {customer.name}
                    </Link>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              <div>
                <dt>Vehicle</dt>
                <dd>
                  {vehicle ? [vehicle.make, vehicle.model, vehicle.year, vehicle.plate].filter(Boolean).join(' ') : '—'}
                </dd>
              </div>
              <div>
                <dt>Product</dt>
                <dd>{product ? `${product.name} (${product.finish})` : '—'}</dd>
              </div>
              <div>
                <dt>Area covered</dt>
                <dd>{installation.area}</dd>
              </div>
              <div>
                <dt>Film used</dt>
                <dd>{metres(installation.metresUsed)}</dd>
              </div>
              <div>
                <dt>LOT number</dt>
                <dd>{roll?.lotNumber ?? installation.lotNumber ?? '—'}</dd>
              </div>
              <div>
                <dt>Hidden tag</dt>
                <dd>{installation.hiddenTag ?? '—'}</dd>
              </div>
              <div>
                <dt>Installer</dt>
                <dd>{installation.installer}</dd>
              </div>
              {showShop && (
                <div>
                  <dt>Sold by</dt>
                  <dd>
                    {!installation.vendorId ? (
                      'Your business'
                    ) : vendor ? (
                      <Link href={`${ADMIN_ROUTES.vendors}/${vendor.id}`} className="c-admin-more">
                        {vendor.shopName}
                      </Link>
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
              )}
              <div>
                <dt>Installed</dt>
                <dd>{format.date(installation.installedAt)}</dd>
              </div>
              <div>
                <dt>Warranty expires</dt>
                <dd>{format.date(installation.warrantyExpiresAt)}</dd>
              </div>
              {product && (
                <div>
                  <dt>Warranty period</dt>
                  <dd>
                    {product.warrantyYears} {product.warrantyYears === 1 ? 'year' : 'years'}
                  </dd>
                </div>
              )}
            </dl>
          </Panel>

          {installation.notes && (
            <Panel title="Notes on the card">
              <p className="whitespace-pre-line">{installation.notes}</p>
            </Panel>
          )}

          {isVoided && (
            <Panel title="Voided">
              <dl className="c-admin-details">
                <div>
                  <dt>Voided at</dt>
                  <dd>{format.dateTime(installation.voidedAt!)}</dd>
                </div>
                <div>
                  <dt>Reason</dt>
                  <dd>{installation.voidReason}</dd>
                </div>
              </dl>
            </Panel>
          )}
        </div>

        <div className="c-admin-stack">
          <Panel title="Vehicle photo">
            {installation.vehiclePhotoKey && storageReady ? (
              // Served by a signed-in route from private storage; next/image cannot fetch it.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`${ADMIN_ROUTES.installations}/${installation.id}/photo`}
                alt={`Vehicle photo for ${installation.warrantyNumber}`}
                className="aspect-[16/10] w-full rounded-md object-cover"
              />
            ) : (
              <p className="c-admin-muted">
                {installation.vehiclePhotoKey
                  ? 'This sale has a photo, but photo storage is not set up, so it cannot be shown.'
                  : isVoided
                    ? 'No photo. Photos cannot be added to a voided sale.'
                    : 'No photo yet. It is printed on the warranty card.'}
              </p>
            )}
            {!isVoided &&
              (storageReady ? (
                <>
                  <AdminForm
                    action={setInstallationPhoto}
                    submitLabel={installation.vehiclePhotoKey ? 'Save new photo' : 'Save photo'}
                    resetOnSuccess
                    quiet
                  >
                    <input type="hidden" name="id" value={installation.id} />
                    <Field label={installation.vehiclePhotoKey ? 'Replace the photo' : 'Add a photo'}>
                      <PhotoInput accept={PHOTO_ACCEPT} />
                    </Field>
                  </AdminForm>
                  {installation.vehiclePhotoKey && (
                    <AdminForm action={removeInstallationPhoto} submitLabel="Remove photo" quiet>
                      <input type="hidden" name="id" value={installation.id} />
                    </AdminForm>
                  )}
                </>
              ) : (
                <PhotoUnavailable />
              ))}
            {isVoided && installation.vehiclePhotoKey && (
              <p className="c-admin-muted text-sm">Kept as evidence: a voided sale keeps its photo.</p>
            )}
          </Panel>

          {!isVoided && isOwner && (
            <Panel title="Void this installation">
              <p className="c-admin-muted">
                {installation.rollId
                  ? `Voiding restores ${metres(installation.metresUsed)} to the roll and invalidates the warranty.`
                  : 'Voiding invalidates the warranty: the public check shows it as void.'}{' '}
                This cannot be undone.
              </p>
              <AdminForm action={voidInstallation} submitLabel="Void installation">
                <input type="hidden" name="id" value={installation.id} />
                <Field label="Reason">
                  <textarea className="c-input" name="reason" rows={3} maxLength={500} required />
                </Field>
              </AdminForm>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
