// Small pieces of the retry policy, kept apart so polite-client.ts reads as the policy itself.

import { pyFloatParse } from '@/lib/py-compat/py-float';

// Python max()/min() keep the first argument unless the second compares strictly greater/smaller (NaN stays out).
export const pyMax = (a: number, b: number): number => (b > a ? b : a);
export const pyMin = (a: number, b: number): number => (b < a ? b : a);

/**
 * What httpx calls a TransportError: network, DNS, TLS, timeout. Node's fetch (undici) reports those as
 * `TypeError('fetch failed')` with the real reason in `cause`, a timeout as TimeoutError and an abort as AbortError.
 * Any other TypeError (bad URL, invalid header, a bug) is NOT a network failure: retrying it only wastes a minute, and
 * its message may quote what we passed in. It propagates at once.
 */
export function isTransportError(e: unknown): e is Error {
  if (!(e instanceof Error)) return false;
  if (e.name === 'TimeoutError' || e.name === 'AbortError') return true;
  return e instanceof TypeError && (e.message === 'fetch failed' || e.cause !== undefined);
}

/** `code` of the underlying system error (ECONNREFUSED, ENOTFOUND, ...), for the "giving up" message. */
export function transportCode(e: Error): string {
  const code = (e.cause as { code?: unknown } | undefined)?.code;
  return typeof code === 'string' ? ` [${code}]` : '';
}

/** `float(Retry-After)` in seconds; the HTTP-date form and an empty value fall back to `fallback` (Python ValueError). */
export function retryAfterSeconds(headers: Headers, fallback: number): number {
  const raw = headers.get('retry-after');
  if (!raw) return fallback;
  try {
    return pyFloatParse(raw);
  } catch {
    return fallback;
  }
}
