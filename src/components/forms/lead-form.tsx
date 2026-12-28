'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useId, useMemo } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import type { LeadFieldName } from '@/lib/config/schema';
import type { LeadFormProps } from '@/lib/content';
import { buildLeadSchema, toFieldErrorCode } from '@/lib/validation/lead';
import { ConsentField, Honeypot } from './lead-form-parts';
import { useLeadSubmit } from './use-lead-submit';

type FormValues = Partial<Record<LeadFieldName, string>> & { consent: boolean };

const INPUT_PROPS: Partial<Record<LeadFieldName, React.InputHTMLAttributes<HTMLInputElement>>> = {
  name: { type: 'text', autoComplete: 'name' },
  phone: { type: 'tel', autoComplete: 'tel', inputMode: 'tel', dir: 'ltr' },
  email: { type: 'email', autoComplete: 'email', dir: 'ltr' },
  vehicleMake: { type: 'text' },
  vehicleModel: { type: 'text' },
  vehicleYear: { type: 'text', inputMode: 'numeric', maxLength: 4 },
  preferredTime: { type: 'text' },
};

/** Single-page lead form (the callback variant uses StepLeadForm); which fields appear comes from config/forms.ts. */
export function LeadForm({
  variant,
  fields,
  serviceOptions,
  phoneRegion,
  privacyHref,
  defaultService,
}: LeadFormProps & { defaultService?: string }) {
  const t = useTranslations('form');
  const id = useId();

  const schema = useMemo(
    () => buildLeadSchema({ fields, phoneRegion, serviceSlugs: serviceOptions.map((o) => o.value) }),
    [fields, phoneRegion, serviceOptions],
  );
  const form = useForm<FormValues>({
    // The schema is built from config at runtime, so its inferred types are wider than FormValues.
    resolver: zodResolver(schema) as unknown as Resolver<FormValues>,
    mode: 'onTouched',
    defaultValues: {
      ...Object.fromEntries(fields.map((f) => [f.name, ''])),
      ...(defaultService && { service: defaultService }),
      consent: false,
    },
  });

  const { honeypotRef, submit, isPending, result } = useLeadSubmit<FormValues>(variant, (result) => {
    if (result.ok) return form.reset();
    for (const [field, code] of Object.entries(result.fieldErrors ?? {})) {
      form.setError(field as keyof FormValues, { message: code });
    }
  });

  const errorText = (code: string | undefined) => (code ? t(`errors.${toFieldErrorCode(code)}`) : null);

  if (result?.ok) {
    return (
      <p role="status" className="c-form-success c-card">
        {t('success')}
      </p>
    );
  }

  return (
    <form className="c-lead-form" aria-labelledby={`${id}-title`} noValidate onSubmit={form.handleSubmit(submit)}>
      <h3 id={`${id}-title`} className="text-lg font-semibold">
        {t(`title.${variant}`)}
      </h3>

      {fields.map(({ name, required }) => {
        const fieldId = `${id}-${name}`;
        const error = form.formState.errors[name]?.message;
        const describedBy = error ? `${fieldId}-error` : undefined;
        const common = {
          id: fieldId,
          className: 'c-input',
          'aria-invalid': error ? true : undefined,
          'aria-describedby': describedBy,
          'aria-required': required || undefined,
          ...form.register(name),
        };
        return (
          <div key={name} className="c-field">
            <label htmlFor={fieldId}>
              {t(`fields.${name}`)}
              {!required && <span className="text-muted-foreground"> {t('optional')}</span>}
            </label>
            {name === 'service' ? (
              <select {...common}>
                <option value="">{t('placeholders.servicePrompt')}</option>
                {serviceOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : name === 'message' ? (
              <textarea {...common} rows={4} maxLength={2000} />
            ) : (
              <input
                {...common}
                {...INPUT_PROPS[name]}
                {...(name === 'phone' && { placeholder: t('placeholders.phone') })}
              />
            )}
            {error && (
              <p id={`${fieldId}-error`} className="c-field-error">
                {errorText(error)}
              </p>
            )}
          </div>
        );
      })}

      <Honeypot id={`${id}-extra`} ref={honeypotRef} />

      <ConsentField
        id={`${id}-consent`}
        privacyHref={privacyHref}
        error={errorText(form.formState.errors.consent?.message)}
        {...form.register('consent')}
      />

      {result && !result.ok && (
        <p role="alert" className="c-form-error c-field-error">
          {t(`result.${result.code}`)}
        </p>
      )}

      <button type="submit" className="c-button" data-variant="primary" disabled={isPending}>
        {isPending ? t('submitting') : t(`submit.${variant}`)}
      </button>
    </form>
  );
}
