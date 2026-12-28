'use client';

import { lazy, Suspense, useRef } from 'react';
import type { LeadFormProps } from '@/lib/content';
import { useNearViewport } from './use-near-viewport';

const StepLeadForm = lazy(() => import('./step-lead-form').then((m) => ({ default: m.StepLeadForm })));

/**
 * Loads the form's JavaScript (phone parsing, steps) only when the form approaches the viewport,
 * so it never competes with the hero for bandwidth or CPU.
 * The slot's min-height (about-contact.css) prevents layout shift when it mounts.
 */
export function LazyLeadForm(props: LeadFormProps) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref);
  return (
    <div ref={ref} className="c-lead-form-slot">
      {near && (
        <Suspense fallback={null}>
          <StepLeadForm {...props} />
        </Suspense>
      )}
    </div>
  );
}
