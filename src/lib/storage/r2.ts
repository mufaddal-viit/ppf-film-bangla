import 'server-only';
import { AwsClient } from 'aws4fetch';
import { env } from '@/lib/env';

/**
 * Private file storage on Cloudflare R2, through its S3 API. The bucket has no public access:
 * files are only read here, by routes that have already checked who is asking.
 * Optional: without the R2_ variables `isStorageConfigured()` is false and callers skip storage.
 */

const TIMEOUT_MS = 10_000;
/** Keys are always built by this app; anything else is a bug, never sent to R2. */
const KEY = /^[a-z0-9-]+(\/[A-Za-z0-9-]+)*\.(pdf|jpg)$/;

export class StorageError extends Error {}

let client: AwsClient | null = null;

export function isStorageConfigured(): boolean {
  return !!(env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_BUCKET);
}

function request(key: string, init: RequestInit): Promise<Response> {
  if (!isStorageConfigured()) throw new StorageError('File storage is not configured.');
  if (!KEY.test(key)) throw new StorageError('Invalid storage key.');
  client ??= new AwsClient({
    accessKeyId: env.R2_ACCESS_KEY_ID!,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
    service: 's3',
    region: 'auto',
    // aws4fetch retries 10 times with backoff by default: close to a minute before a fallback.
    retries: 1,
  });
  const url = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}/${key}`;
  return client.fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
}

async function check(response: Response, action: string): Promise<void> {
  if (response.ok) return;
  await response.body?.cancel();
  throw new StorageError(`R2 ${action} failed with status ${response.status}.`);
}

export const storage = {
  async put(key: string, body: Uint8Array, contentType: 'application/pdf' | 'image/jpeg'): Promise<void> {
    const response = await request(key, {
      method: 'PUT',
      body: body as BodyInit,
      headers: { 'Content-Type': contentType },
    });
    await check(response, 'upload');
  },

  /** The file's bytes, or null when there is no file under that key. */
  async get(key: string): Promise<Uint8Array | null> {
    const response = await request(key, { method: 'GET' });
    if (response.status === 404) {
      await response.body?.cancel();
      return null;
    }
    await check(response, 'download');
    return new Uint8Array(await response.arrayBuffer());
  },

  /** Deleting a key that does not exist succeeds. */
  async delete(key: string): Promise<void> {
    const response = await request(key, { method: 'DELETE' });
    await check(response, 'delete');
  },
};
