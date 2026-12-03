// How many products lovepop.com lists in a collection right now: one GET of /collections/<handle>/products.json (the
// same list the app's scan reads first). The counts stored in a database copy are often far off (a collection that had 4
// products when last scanned has 26 today), so the run asks the site before it decides what to scan. Never retried. The
// first sign of a block (HTTP 429 / 403, a Cloudflare challenge, a redirect) is reported to `onBlocked` and the probe sends
// nothing more; the caller then carries on with the stored sizes. The Cloudflare header is never printed.

import { USER_AGENT } from '@/lib/fetch/fetch-config';
import { fetchFailureCode } from './storefront-preflight';
import { REAL_BASE_URL } from './real-run-paths';

/** The site returns at most this many products per page: a collection this big is "too big" whatever the exact number. */
const PAGE_SIZE = 250;
/** The app waits 1.5 s between two reads of a `.json` list (lib/fetch/polite-client.ts); the probe keeps that pace. */
const PACE_MS = 1_500;

export type SizeProbe = (handle: string) => Promise<number | null>;
export type BlockReporter = (reason: string, status: number | null) => void;

export function liveSizeProbe(header: { name: string; value: string } | null, onBlocked: BlockReporter): SizeProbe {
  let blocked = false;
  const block = (reason: string, status: number | null): null => {
    blocked = true;
    onBlocked(reason, status);
    return null;
  };
  return async (handle) => {
    if (blocked) return null;
    const headers: Record<string, string> = { 'user-agent': USER_AGENT, accept: 'application/json' };
    if (header) headers[header.name] = header.value;
    await new Promise((r) => setTimeout(r, PACE_MS));
    let res: Response;
    try {
      res = await fetch(`${REAL_BASE_URL}/collections/${encodeURIComponent(handle)}/products.json?limit=${PAGE_SIZE}`, {
        headers, redirect: 'manual', signal: AbortSignal.timeout(20_000),
      });
    } catch (e) {
      return block(`the size probe could not reach lovepop.com (${fetchFailureCode(e)})`, null);
    }
    if (res.status === 429 || res.status === 403 || res.headers.get('cf-mitigated') === 'challenge') {
      return block(`lovepop.com answered HTTP ${res.status} to the size probe of ${handle}`, res.status);
    }
    if (res.status >= 300 && res.status < 400) return block(`lovepop.com redirected the size probe of ${handle} (HTTP ${res.status})`, res.status);
    if (!res.ok) return null; // a collection that is gone or a server error of its own: the stored size stands, the site is not blocking us
    try {
      const body = (await res.json()) as { products?: unknown };
      return Array.isArray(body.products) ? body.products.length : null;
    } catch {
      return null;
    }
  };
}
