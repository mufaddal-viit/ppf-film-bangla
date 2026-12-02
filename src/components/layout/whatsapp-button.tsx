import { WhatsAppLogo } from '@/components/icons/brand';
import { TrackedLink } from '@/components/ui/tracked-link';

/**
 * Round WhatsApp button fixed to the bottom right of every page. On small screens it sits above
 * the quick-actions bar when that bar is shown. The label is the accessible name and, on desktop,
 * a hover hint.
 */
export function WhatsAppButton({
  whatsappUrl,
  label,
  aboveBar,
}: {
  whatsappUrl: string;
  label: string;
  aboveBar: boolean;
}) {
  return (
    <TrackedLink
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="c-whatsapp-fab"
      data-above-bar={aboveBar || undefined}
      event={{ name: 'whatsapp_click', location: 'floating-button' }}
    >
      <WhatsAppLogo className="size-7 lg:size-8" />
      <span aria-hidden="true" className="c-whatsapp-fab-label">
        {label}
      </span>
    </TrackedLink>
  );
}
