import 'server-only';
import { rateLimit } from '@/lib/security/rate-limit';
import { getRequestMeta, isAllowedOrigin } from '@/lib/security/request';
import { createActionPipeline } from './pipeline';

/** The pipeline wired to real infrastructure. Use this to define every server action. */
export const defineAction = createActionPipeline({
  getRequestMeta,
  isAllowedOrigin,
  rateLimit,
});
