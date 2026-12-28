'use client';

import { useEffect } from 'react';
import { captureAttribution } from '@/lib/tracking/attribution';

/** Remembers where a first-time visitor came from, so it can be saved with a later enquiry. */
export function AttributionCapture() {
  useEffect(captureAttribution, []);
  return null;
}
