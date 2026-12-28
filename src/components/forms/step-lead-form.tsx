'use client';

import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { LeadFormProps } from '@/lib/content';
import {
  checkLeadStep,
  formatPhone,
  LEAD_STEPS as STEPS,
  NAME_LENGTH,
  PHONE_MAX_LENGTH,
  toFieldErrorCode,
  type LeadStep as Step,
} from '@/lib/validation/lead-fields';
import { Honeypot } from './honeypot';
import { useLeadSubmit } from './use-lead-submit';

type Values = Record<Step, string>;
type Errors = Partial<Values>;

const INPUT_PROPS: Record<Step, React.InputHTMLAttributes<HTMLInputElement>> = {
  name: {
    type: 'text',
    autoComplete: 'name',
    autoCapitalize: 'words',
    enterKeyHint: 'next',
    maxLength: NAME_LENGTH.max,
  },
  phone: {
    type: 'tel',
    autoComplete: 'tel',
    inputMode: 'tel',
    dir: 'ltr',
    enterKeyHint: 'send',
    maxLength: PHONE_MAX_LENGTH,
  },
};

/** Ignores the second half of a double click or double Enter, which would land on the new step's button. */
const STEP_COOLDOWN_MS = 350;

/**
 * The site's lead form, one question at a time: name, then phone, then a thank-you screen. On a
 * product page the product is shown above the question and saved with the lead.
 * Steps are checked in the browser with small rules (lead-fields.ts); the server checks
 * everything again with Zod. Validation is synchronous so the next input can take focus inside
 * the tap itself, which iOS needs to keep the keyboard open.
 */
export function StepLeadForm({ variant, phoneRegion, product }: LeadFormProps) {
  const t = useTranslations('form');
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const stepChangedAt = useRef(-Infinity);
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<'none' | 'forward' | 'back'>('none');
  const [values, setValues] = useState<Values>({ name: '', phone: '' });
  const [errors, setErrors] = useState<Errors>({});

  const { honeypotRef, submit, isPending, result, reset } = useLeadSubmit<Values & { service?: string }>(
    variant,
    (result) => {
      if (!result.ok && result.fieldErrors) showErrors(result.fieldErrors);
    },
  );

  const field = STEPS[step]!;
  const isLast = step === STEPS.length - 1;

  /** Renders the step at once, then puts the cursor in its input. */
  function goTo(next: number, nextErrors: Errors = {}) {
    if (next !== step) stepChangedAt.current = performance.now();
    flushSync(() => {
      setDirection(next === step ? 'none' : next > step ? 'forward' : 'back');
      setStep(next);
      setErrors(nextErrors);
    });
    inputRef.current?.focus();
  }

  /** Shows errors on the first step that has one. */
  function showErrors(found: Errors) {
    const index = STEPS.findIndex((name) => found[name]);
    if (index >= 0) goTo(index, found);
  }

  function update(change: Partial<Values>) {
    if (isPending) return;
    stepChangedAt.current = -Infinity; // an answer was given, so the next submit is meant
    setValues((current) => ({ ...current, ...change }));
    setErrors((current) => ({ ...current, ...Object.fromEntries(Object.keys(change).map((key) => [key, undefined])) }));
    if (result) reset();
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (isPending) return;
    if (performance.now() - stepChangedAt.current < STEP_COOLDOWN_MS) {
      inputRef.current?.focus(); // the stray click moved focus to the button
      return;
    }
    // Every answer given so far, so an earlier step is checked again before sending.
    const found: Errors = {};
    for (const name of STEPS.slice(0, step + 1)) {
      const code = checkLeadStep(name, values[name], phoneRegion);
      if (code) found[name] = code;
    }
    if (Object.keys(found).length > 0) showErrors(found);
    else if (!isLast) goTo(step + 1);
    else void submit({ ...values, ...(product && { service: product.slug }) });
  }

  function onBack() {
    if (isPending) return;
    reset();
    goTo(step - 1);
  }

  if (result?.ok) {
    return (
      <ThanksScreen name={values.name.trim()} phone={formatPhone(values.phone, phoneRegion)} product={product?.name} />
    );
  }

  const errorText = (code: string | undefined) => (code ? t(`errors.${toFieldErrorCode(code)}`) : null);
  const inputId = `${id}-${field}`;
  const error = errorText(errors[field]);

  return (
    <form
      className="c-step-form"
      aria-labelledby={`${id}-title`}
      noValidate
      onSubmit={onSubmit}
      onKeyDown={(event) => {
        // A held Enter key must not run through the steps.
        if (event.key === 'Enter' && event.repeat) event.preventDefault();
      }}
    >
      <div className="c-step-head">
        <h3 id={`${id}-title`}>{t(`title.${variant}`)}</h3>
        {product && (
          <p className="c-step-product">
            <span className="sr-only">{t('steps.product')} </span>
            {product.name}
          </p>
        )}
        <div aria-hidden="true" className="c-step-bar">
          {STEPS.map((name, index) => (
            <span key={name} data-done={index <= step || undefined} />
          ))}
        </div>
      </div>

      {/* The key remounts the panel on every step, which replays the slide. */}
      <div key={field} className="c-step-panel" data-direction={direction}>
        <label htmlFor={inputId} className="c-step-question">
          {t(`steps.questions.${field}`)}
        </label>
        <input
          {...INPUT_PROPS[field]}
          ref={inputRef}
          id={inputId}
          name={field}
          className="c-input c-step-input"
          value={values[field]}
          onChange={(event) => update({ [field]: event.target.value })}
          readOnly={isPending}
          placeholder={t(`steps.placeholders.${field}`)}
          aria-required="true"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
        />
        {error && (
          <p id={`${inputId}-error`} role="alert" className="c-field-error">
            {error}
          </p>
        )}
      </div>

      <Honeypot id={`${id}-extra`} ref={honeypotRef} />

      {result && !result.ok && (
        <p role="alert" className="c-field-error">
          {t(`result.${result.code}`)}
        </p>
      )}

      {/* aria-disabled instead of disabled while sending, so keyboard focus is not lost. */}
      <div className="c-step-actions">
        {step > 0 && (
          <button type="button" className="c-button" onClick={onBack} aria-disabled={isPending || undefined}>
            <ArrowLeft aria-hidden="true" className="size-4 rtl:-scale-x-100" />
            {t('steps.back')}
          </button>
        )}
        <button type="submit" className="c-button" data-variant="primary" aria-disabled={isPending || undefined}>
          {isPending ? t('submitting') : isLast ? t(`submit.${variant}`) : t('steps.next')}
          {!isLast && <ArrowRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />}
        </button>
      </div>
    </form>
  );
}

/** Final screen. It takes focus, so screen readers announce it and keyboard users are not lost. */
function ThanksScreen({ name, phone, product }: { name: string; phone: string; product: string | undefined }) {
  const t = useTranslations('form');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div ref={ref} tabIndex={-1} role="group" aria-labelledby="lead-thanks" className="c-step-thanks">
      <span aria-hidden="true" className="c-step-check">
        <Check className="size-8" />
      </span>
      <h3 id="lead-thanks">{t('steps.thanks', { name })}</h3>
      <p>
        {t.rich(product ? 'steps.thanksBodyProduct' : 'steps.thanksBody', {
          product: product ?? '',
          phone: () => (
            <bdi dir="ltr" className="whitespace-nowrap">
              {phone}
            </bdi>
          ),
        })}
      </p>
    </div>
  );
}
