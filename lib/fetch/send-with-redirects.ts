// One GET of the polite client with redirects followed by hand, kept apart so polite-client.ts reads as the policy.
// The secret header goes only to the storefront origin and is dropped when a redirect leaves it.

import type { FetchLike } from '@/lib/domain/injectables';
import type { SecretHeader } from './fetch-config';
import { FetchError } from './http-errors';
import { redirectTarget, sameOrigin, TransportFailure } from './request-guards';
import { isTransportError } from './retry-math';

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const MAX_REDIRECTS = 20;

export interface HttpResult {
  status: number;
  headers: Headers;
  text: string;
}

export interface SendOptions {
  fetch: FetchLike;
  /** Storefront origin: the only origin that receives the secret header. */
  base: string;
  userAgent: string;
  secret: SecretHeader | null;
  timeoutMs: number;
}

/** The request for one hop; built before the transport is touched, so a failure here is never taken for a network error. */
function buildRequest(url: string, opts: SendOptions): Request {
  const headers = new Headers({ 'User-Agent': opts.userAgent });
  if (opts.secret && sameOrigin(url, opts.base)) headers.set(opts.secret.name, opts.secret.value);
  return new Request(url, { headers, redirect: 'manual', signal: AbortSignal.timeout(opts.timeoutMs) });
}

/**
 * One GET with redirects followed by hand. Only the transport call and the body read can fail with TransportFailure
 * (the one error the retry loop retries).
 */
export async function sendWithRedirects(startUrl: string, opts: SendOptions): Promise<HttpResult> {
  let url = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const request = buildRequest(url, opts);
    let res: Response;
    try {
      res = await opts.fetch(request);
    } catch (e) {
      throw isTransportError(e) ? new TransportFailure(e) : e;
    }
    const location = res.headers.get('location');
    if (REDIRECT_STATUSES.has(res.status) && location) {
      await res.body?.cancel();
      url = redirectTarget(url, location, startUrl);
      continue;
    }
    try {
      return { status: res.status, headers: res.headers, text: await res.text() };
    } catch (e) {
      throw isTransportError(e) ? new TransportFailure(e) : e;
    }
  }
  throw new FetchError(`Too many redirects for ${startUrl}`);
}
