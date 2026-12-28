'use client';

import { useTranslations } from 'next-intl';
import type { ComponentProps, Ref } from 'react';
import { Link } from '@/i18n/navigation';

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

type ConsentFieldProps = ComponentProps<'input'> & { id: string; error: string | null; privacyHref: string };

export function ConsentField({ id, error, privacyHref, ...inputProps }: ConsentFieldProps) {
  const t = useTranslations('form');
  return (
    <div className="c-field">
      <div className="flex items-start gap-1">
        {/* A 44px box around the 20px checkbox, so the tap target is big enough on its own. */}
        <label className="-ms-3 -mt-2.5 grid size-11 shrink-0 cursor-pointer place-items-center">
          <input
            {...inputProps}
            id={id}
            type="checkbox"
            className="size-5"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        </label>
        <label htmlFor={id}>
          {t('consent')} {/* New tab, so reading the policy does not lose the answers. */}
          <Link href={privacyHref} target="_blank" className="underline">
            {t('consentLink')}
          </Link>
        </label>
      </div>
      {error && (
        <p id={`${id}-error`} className="c-field-error">
          {error}
        </p>
      )}
    </div>
  );
}
