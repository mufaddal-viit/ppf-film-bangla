import { ShieldAlert, ShieldCheck, ShieldOff } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { siteConfig } from '@/lib/config';
import { customerRepository } from '@/lib/db/repositories/customer.repository';
import { installationRepository } from '@/lib/db/repositories/installation.repository';
import { productRepository } from '@/lib/db/repositories/product.repository';
import { vendorRepository } from '@/lib/db/repositories/vendor.repository';
import { warrantyStatus } from '@/lib/pdf/warranty-data';
import { rateLimit } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<'/[locale]/warranty/[number]'>): Promise<Metadata> {
  const { number } = await params;
  return {
    title: `Warranty ${number} — ${siteConfig.business.name}`,
    robots: { index: false, follow: false },
  };
}

const FORMAT_DATE = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

/** Warranty numbers look like PPF-2026-00042. Anything else is rejected before the database. */
const WARRANTY_NUMBER = /^PPF-\d{4}-\d{5,6}$/;
/** Per IP. A person checks a handful of numbers; a script guessing numbers is stopped quickly. */
const LOOKUP_RATE_RULE = { requests: 10, windowSeconds: 60 };

/**
 * Public warranty check: anyone with a warranty number can see whether it is valid, for which
 * product and vehicle model, and until when. No personal data (name, phone, plate) and no PDF:
 * warranty numbers are sequential, so they are easy to guess.
 */
export default async function WarrantyLookupPage({ params }: PageProps<'/[locale]/warranty/[number]'>) {
  const { locale, number: rawNumber } = await params;
  setRequestLocale(locale);

  const number = rawNumber.trim().toUpperCase();
  if (!WARRANTY_NUMBER.test(number)) notFound();

  const { ip } = await getRequestMeta();
  const { success } = await rateLimit('warranty-lookup', ip, LOOKUP_RATE_RULE);
  if (!success) {
    return (
      <div className="c-container py-10">
        <p className="mx-auto max-w-md text-center" role="alert">
          Too many lookups. Please wait a minute and try again.
        </p>
      </div>
    );
  }

  const installation = await installationRepository.findByWarrantyNumber(number);
  if (!installation) notFound();

  const [customer, product, vendor] = await Promise.all([
    customerRepository.findById(installation.customerId),
    productRepository.findById(installation.productId),
    vendorRepository.findById(installation.vendorId),
  ]);

  const vehicle = customer?.vehicles.find((v) => v.id === installation.vehicleId) ?? null;
  const status = warrantyStatus(installation);
  const isVoided = status === 'voided';
  const isExpired = status === 'expired';
  const StatusIcon = isVoided ? ShieldOff : isExpired ? ShieldAlert : ShieldCheck;
  const statusLabel = isVoided ? 'Voided' : isExpired ? 'Expired' : 'Valid';
  const statusClass = isVoided ? 'text-danger' : isExpired ? 'text-warning' : 'text-success';

  return (
    <div className="c-container py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 text-center">
          <StatusIcon className={`mx-auto mb-3 h-16 w-16 ${statusClass}`} aria-hidden="true" />
          <h1 className="text-3xl font-bold">{installation.warrantyNumber}</h1>
          <p className={`mt-2 text-lg font-semibold ${statusClass}`}>{statusLabel}</p>
        </div>

        <div className="c-card divide-y divide-border">
          <dl className="c-warranty-details">
            {vehicle && (
              <div className="c-warranty-row">
                <dt>Vehicle</dt>
                <dd>{[vehicle.make, vehicle.model, vehicle.year].filter(Boolean).join(' ')}</dd>
              </div>
            )}
            {product && (
              <>
                <div className="c-warranty-row">
                  <dt>Product</dt>
                  <dd>
                    {product.name} ({product.finish})
                  </dd>
                </div>
                <div className="c-warranty-row">
                  <dt>Warranty period</dt>
                  <dd>
                    {product.warrantyYears} {product.warrantyYears === 1 ? 'year' : 'years'}
                  </dd>
                </div>
              </>
            )}
            <div className="c-warranty-row">
              <dt>Area protected</dt>
              <dd>{installation.area}</dd>
            </div>
            <div className="c-warranty-row">
              <dt>Installation date</dt>
              <dd>{FORMAT_DATE.format(installation.installedAt)}</dd>
            </div>
            <div className="c-warranty-row">
              <dt>Warranty expires</dt>
              <dd>{FORMAT_DATE.format(installation.warrantyExpiresAt)}</dd>
            </div>
            <div className="c-warranty-row">
              <dt>Installation shop</dt>
              {/* An owner sale has no shop: the business fitted it. */}
              <dd>{installation.vendorId ? (vendor?.shopName ?? '—') : siteConfig.business.name}</dd>
            </div>
          </dl>
        </div>

        <p className="mt-8 text-center text-sm text-muted-foreground">
          This warranty was issued by {siteConfig.business.name}.
          {siteConfig.contact.phone && (
            <>
              {' '}
              Contact us at{' '}
              <a href={`tel:${siteConfig.contact.phone}`} className="underline" dir="ltr">
                {siteConfig.contact.phone}
              </a>{' '}
              for questions.
            </>
          )}
        </p>
      </div>
    </div>
  );
}
