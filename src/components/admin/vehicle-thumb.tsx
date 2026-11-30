import Link from 'next/link';
import { ADMIN_ROUTES } from '@/lib/admin/constants';

type VehicleThumbProps = { installationId: string; label: string; size?: 'sm' | 'md' };

/**
 * Thumbnail of a sale's vehicle photo, linking to the sale. The image comes from the signed-in photo
 * route (`?size=thumb`, a 320 px copy), never straight from storage.
 */
export function VehicleThumb({ installationId, label, size = 'sm' }: VehicleThumbProps) {
  const box = size === 'md' ? 'h-16 w-24' : 'h-10 w-16';
  return (
    <Link href={`${ADMIN_ROUTES.installations}/${installationId}`} className="inline-block shrink-0">
      {/* Private, signed-in route: next/image cannot fetch it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${ADMIN_ROUTES.installations}/${installationId}/photo?size=thumb`}
        alt={label}
        loading="lazy"
        decoding="async"
        className={`${box} rounded object-cover`}
      />
    </Link>
  );
}
