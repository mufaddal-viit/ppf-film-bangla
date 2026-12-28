'use client';

import { useMutation } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { useRef } from 'react';
import { submitCallback, submitContact, submitQuote } from '@/app/actions/leads';
import type { ActionEnvelope } from '@/lib/actions/pipeline';
import type { LeadType } from '@/lib/config/schema';
import type { ActionResult } from '@/lib/errors';
import { getAttribution } from '@/lib/tracking/attribution';
import { track } from '@/lib/tracking/track';

const ACTIONS: Record<LeadType, (input: ActionEnvelope) => Promise<ActionResult<null>>> = {
  quote: submitQuote,
  contact: submitContact,
  callback: submitCallback,
};

/** A hung connection ends in the generic error. Trying again is safe: the server drops repeats. */
const TIMEOUT_MS = 30_000;

/** Sends a lead through its server action with attribution and the honeypot value. Shared by every lead form. */
export function useLeadSubmit<Values extends object>(variant: LeadType, onResult: (r: ActionResult<null>) => void) {
  const locale = useLocale();
  const honeypotRef = useRef<HTMLInputElement>(null);
  // isPending only changes on the next render, which is too late to stop a double click.
  const sending = useRef(false);

  const mutation = useMutation({
    // The default mode pauses while offline, which would leave the button on "Sending…" forever.
    networkMode: 'always',
    mutationFn: async (values: Values): Promise<ActionResult<null>> => {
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
    },
    onSuccess: (result) => {
      if (result.ok) track({ name: 'form_submit', form: variant });
      onResult(result);
    },
    onSettled: () => {
      sending.current = false;
    },
  });

  function submit(values: Values) {
    if (sending.current) return;
    sending.current = true;
    mutation.mutate(values);
  }

  return { honeypotRef, submit, isPending: mutation.isPending, result: mutation.data, reset: mutation.reset };
}
