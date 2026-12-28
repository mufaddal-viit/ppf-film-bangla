'use client';

import { useLocale } from 'next-intl';
import { useRef, useState } from 'react';
import { submitCallback, submitQuote } from '@/app/actions/leads';
import type { ActionEnvelope } from '@/lib/actions/pipeline';
import type { FormVariant } from '@/lib/config/schema';
import type { ActionResult } from '@/lib/errors';
import { getAttribution } from '@/lib/tracking/attribution';
import { track } from '@/lib/tracking/track';

const ACTIONS: Record<FormVariant, (input: ActionEnvelope) => Promise<ActionResult<null>>> = {
  quote: submitQuote,
  callback: submitCallback,
};

/** A hung connection ends in the generic error. Trying again is safe: the server drops repeats. */
const TIMEOUT_MS = 30_000;

/** Sends a lead through its server action with attribution and the honeypot value. */
export function useLeadSubmit<Values extends object>(variant: FormVariant, onResult: (r: ActionResult<null>) => void) {
  const locale = useLocale();
  const honeypotRef = useRef<HTMLInputElement>(null);
  // isPending only changes on the next render, which is too late to stop a double click.
  const sending = useRef(false);
  const [isPending, setIsPending] = useState(false);
  const [result, setResult] = useState<ActionResult<null>>();

  async function send(values: Values): Promise<ActionResult<null>> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        ACTIONS[variant]({
          payload: { ...values, context: { locale, sourcePage: window.location.pathname, ...getAttribution() } },
          security: { honeypot: honeypotRef.current?.value },
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS);
        }),
      ]);
    } catch {
      // The request never got an answer (offline, timed out, or a new deployment): show the generic error.
      return { ok: false, code: 'INTERNAL' };
    } finally {
      clearTimeout(timer);
    }
  }

  async function submit(values: Values) {
    if (sending.current) return;
    sending.current = true;
    setIsPending(true);
    setResult(undefined);
    const answer = await send(values);
    sending.current = false;
    setIsPending(false);
    setResult(answer);
    if (answer.ok) track({ name: 'form_submit', form: variant });
    onResult(answer);
  }

  return { honeypotRef, submit, isPending, result, reset: () => setResult(undefined) };
}
