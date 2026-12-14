import Image from 'next/image';

/**
 * The header and menu-sheet logo. It is a pre-sized 383×120 PNG (15 KB, public/brand/logo-phantom-header.png,
 * trimmed from logo-phantom.png), served as is: it paints on first load with no round trip through the
 * image optimizer, which on a cold dev server or a slow phone connection left the header empty.
 * Rendered 40px tall (128px wide) on phones and tablets; 36px from lg, as the desktop header always had.
 */
export function HeaderLogo({ alt, className = '' }: { alt: string; className?: string }) {
  return (
    <Image
      src="/brand/logo-phantom-header.png"
      alt={alt}
      width={128}
      height={40}
      unoptimized
      loading="eager"
      className={`h-10 w-auto lg:h-9 ${className}`}
    />
  );
}
