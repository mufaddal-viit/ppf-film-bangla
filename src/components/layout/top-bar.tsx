import { Clock, MapPin, Phone } from 'lucide-react';
import { WhatsAppIcon } from '@/components/icons/brand';
import { TrackedLink } from '@/components/ui/tracked-link';
import type { SiteView } from '@/lib/content';
import { LanguageSwitcher } from './language-switcher';

type TopBarLabels = { whatsapp: string; areaServed: string | null; language: string };

export function TopBar({
  site,
  whatsappUrl,
  labels,
  locales,
}: {
  site: SiteView;
  whatsappUrl: string;
  labels: TopBarLabels;
  locales: Array<{ code: string; label: string }>;
}) {
  return (
    <div className="c-top-bar">
      {/* One line at normal text size (hours from md, service area from lg); wraps rather than overflows when text is enlarged. */}
      <div className="c-container flex flex-wrap items-center justify-between gap-x-4 sm:gap-x-6">
        <ul className="flex min-w-0 flex-wrap items-center gap-x-4 sm:gap-x-6">
          <li>
            <TrackedLink href={`tel:${site.phone.e164}`} event={{ name: 'call_click', location: 'top-bar' }}>
              <Phone aria-hidden="true" className="size-4" />
              <span dir="ltr" className="whitespace-nowrap">
                {site.phone.display}
              </span>
            </TrackedLink>
          </li>
          {site.whatsapp.enabled && (
            <li>
              <TrackedLink
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                event={{ name: 'whatsapp_click', location: 'top-bar' }}
              >
                <WhatsAppIcon className="size-4" />
                {labels.whatsapp}
              </TrackedLink>
            </li>
          )}
          {site.hours[0] && (
            <li className="hidden items-center gap-1.5 whitespace-nowrap md:inline-flex">
              <Clock aria-hidden="true" className="size-4" />
              {site.hours[0].days} <span dir="ltr">{site.hours[0].time}</span>
            </li>
          )}
          {labels.areaServed && (
            <li className="hidden items-center gap-1.5 lg:inline-flex">
              <MapPin aria-hidden="true" className="size-4" />
              {labels.areaServed}
            </li>
          )}
        </ul>
        <LanguageSwitcher current={site.locale} locales={locales} label={labels.language} />
      </div>
    </div>
  );
}
