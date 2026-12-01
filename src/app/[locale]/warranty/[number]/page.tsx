import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { PublicWarrantyCard } from '@/components/warranty/public-card';
import { WarrantySearchForm } from '@/components/warranty/search-form';
import { siteConfig } from '@/lib/config';
import { installationRepository } from '@/lib/db/repositories/installation.repository';
import { loadWarrantyCard } from '@/lib/pdf/warranty-data';
import { rateLimit } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { toPublicCard } from '@/lib/warranty/public-card';

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<'/[locale]/warranty/[number]'>): Promise<Metadata> {
  const { number } = await params;
  return {
    // The layout's title template adds the brand.
    title: `Warranty ${decodeURIComponent(number).slice(0, 20)}`,
    robots: { index: false, follow: false },
  };
}

/** Warranty numbers look like PPF-2026-00042. Anything else is rejected before the database. */
const WARRANTY_NUMBER = /^PPF-\d{4}-\d{5,6}$/;
/** Per IP. A person checks a handful of numbers; a script guessing numbers is stopped quickly. */
const LOOKUP_RATE_RULE = { requests: 10, windowSeconds: 60 };

/**
 * Public warranty check: the warranty card drawn as a page, with only its public fields (see
 * toPublicCard). Warranty numbers are sequential, so they are easy to guess: no owner details,
 * plate, hidden tag, notes, photo or PDF here, and lookups are rate limited per IP.
 */
export default async function WarrantyLookupPage({ params }: PageProps<'/[locale]/warranty/[number]'>) {
  const { locale, number: rawNumber } = await params;
  setRequestLocale(locale);

  const number = decodeURIComponent(rawNumber).trim().toUpperCase();
  const searchAgain = (title: string, detail: string) => (
    <div className="c-container c-warranty-page">
      <div className="c-warranty-message" role="alert">
        <strong>{title}</strong>
        <p>{detail}</p>
      </div>
      <WarrantySearchForm locale={locale} defaultValue={WARRANTY_NUMBER.test(number) ? number : ''} />
    </div>
  );

  if (!WARRANTY_NUMBER.test(number)) {
    return searchAgain('That is not a warranty number', 'A warranty number looks like PPF-2026-00042.');
  }

  const { ip } = await getRequestMeta();
  const { success } = await rateLimit('warranty-lookup', ip, LOOKUP_RATE_RULE);
  if (!success) return searchAgain('Too many checks', 'Please wait a minute, then try again.');

  const installation = await installationRepository.findByWarrantyNumber(number);
  if (!installation) {
    return searchAgain(
      'No warranty found',
      `There is no warranty ${number}. Check the number on your card, or contact ${siteConfig.business.name}.`,
    );
  }

  const card = toPublicCard(await loadWarrantyCard(installation));

  return (
    <div className="c-container c-warranty-page">
      <div className="c-warranty-intro">
        <h1>Warranty check</h1>
        <p>This is the official record of this warranty, issued by {siteConfig.business.name}.</p>
      </div>
      <PublicWarrantyCard card={card} logo={siteConfig.business.logo} />
      <div className="c-warranty-actions">
        <Link href="/warranty">Check another warranty</Link>
        <span dir="ltr">Questions? Call {siteConfig.contact.phone}</span>
      </div>
    </div>
  );
}
