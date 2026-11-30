// Small pieces of the retry policy, kept apart so polite-client.ts reads as the policy itself.

import { pyFloatParse } from '@/lib/py-compat/py-float';

// Python max()/min() keep the first argument unless the second compares strictly greater/smaller (NaN stays out).
export const pyMax = (a: number, b: number): number => (b > a ? b : a);
export const pyMin = (a: number, b: number): number => (b < a ? b : a);

/** What httpx calls a TransportError: network, DNS, TLS, timeout. Anything else is a bug and propagates. */
export function isTransportError(e: unknown): e is Error {
  return e instanceof Error && (e instanceof TypeError || e.name === 'TimeoutError' || e.name === 'AbortError');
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
