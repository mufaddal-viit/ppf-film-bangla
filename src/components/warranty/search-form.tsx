'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';

type Props = { locale: string; defaultValue?: string };

/** Same format the server accepts; checked here only to give a quick hint. */
const WARRANTY_NUMBER = /^PPF-\d{4}-\d{5,6}$/;

/** Warranty number search: opens /{locale}/warranty/{number}. */
export function WarrantySearchForm({ locale, defaultValue = '' }: Props) {
  const [number, setNumber] = useState(defaultValue);
  const [error, setError] = useState('');
  const router = useRouter();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const value = number.trim().toUpperCase().replace(/\s+/g, '');
    if (!WARRANTY_NUMBER.test(value)) {
      setError('A warranty number looks like PPF-2026-00042.');
      return;
    }
    setError('');
    router.push(`/${locale}/warranty/${encodeURIComponent(value)}`);
  }

  return (
    <form onSubmit={handleSubmit} className="c-warranty-search" noValidate>
      <label htmlFor="warranty-number">Warranty number</label>
      <div className="c-warranty-search-row">
        <input
          id="warranty-number"
          className="c-input"
          type="text"
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          placeholder="PPF-2026-00042"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          dir="ltr"
          maxLength={20}
          aria-describedby="warranty-number-hint"
          aria-invalid={error ? true : undefined}
          required
        />
        <button type="submit" className="c-button" data-variant="primary">
          Check warranty
        </button>
      </div>
      <p id="warranty-number-hint" className="c-warranty-hint" role={error ? 'alert' : undefined}>
        {error || 'Printed at the top of your warranty card, after "Warranty ID".'}
      </p>
    </form>
  );
}
