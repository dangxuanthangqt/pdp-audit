// Small checks around one request of the polite client, kept apart so polite-client.ts reads as the policy itself.

import { FetchError } from './http-errors';
import { transportCode } from './retry-math';

export const sameOrigin = (a: string, b: string): boolean => new URL(a).origin === new URL(b).origin;

/** A request path: starts with '/', so `base + path` cannot change the host; no control characters (log/header injection). */
const VALID_PATH = /^\/[^\u0000-\u001f\u007f]*$/;
export const isValidPath = (path: string): boolean => VALID_PATH.test(path);

/** The transport failed (network, DNS, TLS, timeout): the only thing the retry loop catches. Carries a safe summary. */
export class TransportFailure extends Error {
  constructor(cause: Error) {
    super(`${cause.name}: ${cause.message}${transportCode(cause)}`, { cause });
  }
}

/** Absolute http(s) URL a redirect points to; anything else is a FetchError, not a network error to retry. */
export function redirectTarget(from: string, location: string, startUrl: string): string {
  let target: URL;
  try {
    target = new URL(location, from);
  } catch {
    throw new FetchError(`Invalid redirect for ${startUrl}`);
  }
  if (target.protocol !== 'https:' && target.protocol !== 'http:') throw new FetchError(`Invalid redirect for ${startUrl}`);
  return target.toString();
}
