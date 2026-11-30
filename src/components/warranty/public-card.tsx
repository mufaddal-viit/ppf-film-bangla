import { Lock } from 'lucide-react';
import Image from 'next/image';
import { PRIVATE, type PublicCard, type PublicValue } from '@/lib/warranty/public-card';

const STATUS = {
  valid: { label: 'Valid', tone: 'valid' },
  expired: { label: 'Expired', tone: 'expired' },
  voided: { label: 'Void', tone: 'void' },
} as const;

function Value({ value }: { value: PublicValue }) {
  if (value === PRIVATE) {
    return (
      <dd className="c-wcard-private">
        <Lock className="size-3.5" aria-hidden="true" focusable="false" />
        Private
      </dd>
    );
  }
  return value ? <dd>{value}</dd> : <dd className="c-wcard-empty">—</dd>;
}

/**
 * The warranty card as a web page, drawn like the PDF (header band, letter-spaced ID, red section
 * titles, three-column fields, dotted rules, red bar beside the product). Only the public fields of
 * the card are passed in (see toPublicCard), so nothing private can be rendered by mistake.
 */
type Logo = { src: string; width: number; height: number };

export function PublicWarrantyCard({ card, logo }: { card: PublicCard; logo: Logo }) {
  const status = STATUS[card.status];
  return (
    <article
      className="c-wcard"
      dir="ltr"
      data-status={status.tone}
      aria-label={`Warranty card ${card.warrantyNumber}`}
    >
      <header className="c-wcard-head">
        <Image src={logo.src} alt="" width={logo.width} height={logo.height} className="c-wcard-logo" />
        <p className="c-wcard-brand">{card.brand}</p>
        <p className="c-wcard-status" data-tone={status.tone}>
          {status.label}
        </p>
      </header>

      <p className="c-wcard-id" dir="ltr">
        Warranty ID: {card.warrantyNumber}
      </p>

      {card.status === 'voided' && (
        <p className="c-wcard-void" role="status">
          This warranty has been voided and is no longer valid.
        </p>
      )}

      {card.sections.map((section) => (
        <section key={section.title} className="c-wcard-section">
          <h2 className="c-wcard-title">{section.title}</h2>
          <dl className="c-wcard-fields" data-accent={section.accent || undefined}>
            {section.fields.map((field) => (
              <div key={field.label} className="c-wcard-field" data-wide={field.wide || undefined}>
                <dt>{field.label}</dt>
                <Value value={field.value} />
              </div>
            ))}
          </dl>
        </section>
      ))}

      <footer className="c-wcard-foot">
        Private details are hidden on this public page. The owner&apos;s full warranty card shows everything.
      </footer>
    </article>
  );
}
