'use client';

import { useTranslations } from 'next-intl';
import type { Ref } from 'react';

/**
 * Hidden from people and assistive tech, filled in by naive bots. The name means nothing to browsers and
 * password managers, and the data attributes opt out of their autofill, which would lose a real lead.
 */
export function Honeypot({ id, ref }: { id: string; ref: Ref<HTMLInputElement> }) {
  const t = useTranslations('form');
  return (
    <div aria-hidden="true" className="absolute -start-[9999px] h-px w-px overflow-hidden">
      <label htmlFor={id}>{t('honeypotLabel')}</label>
      <input
        ref={ref}
        id={id}
        name="extra_info"
        type="text"
        tabIndex={-1}
        autoComplete="off"
        data-1p-ignore=""
        data-bwignore=""
        data-lpignore="true"
      />
    </div>
  );
}
