import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { WarrantySearchForm } from '@/components/warranty/search-form';
import { siteConfig } from '@/lib/config';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: `Check warranty — ${siteConfig.business.name}`,
    description: `Check a ${siteConfig.business.name} warranty card by its number: status, product, vehicle and coverage dates.`,
  };
}

export default async function WarrantyPage({ params }: PageProps<'/[locale]/warranty'>) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="c-container c-warranty-page">
      <div className="c-warranty-intro">
        <h1>Check a warranty</h1>
        <p>
          Every {siteConfig.business.name} installation comes with a warranty card. Enter its number to see whether it
          is valid, what it covers and until when.
        </p>
      </div>
      <WarrantySearchForm locale={locale} />
      <ul className="c-warranty-help">
        <li>
          <strong>Have the card?</strong>
          Scan the QR code in its top corner. It opens the warranty straight away.
        </li>
        <li>
          <strong>Buying a used car?</strong>
          Ask the seller for the warranty number and check the vehicle and coverage dates here.
        </li>
        <li>
          <strong>Your privacy</strong>
          The owner&apos;s name, phone, email and plate are never shown on this page.
        </li>
      </ul>
    </div>
  );
}
