// How many products lovepop.com lists in a collection right now: one GET of /collections/<handle>/products.json (the
// same list the app's scan reads first). The counts stored in a database copy are often far off (a collection that had 4
// products when last scanned has 26 today), so the run asks the site before it decides what to scan. Never retried; the
// first sign of a block returns null and the caller carries on with the stored count. The Cloudflare header is never printed.

import { USER_AGENT } from '@/lib/fetch/fetch-config';
import { REAL_BASE_URL } from './real-run-paths';

/** The site returns at most this many products per page: a collection this big is "too big" whatever the exact number. */
const PAGE_SIZE = 250;

export type SizeProbe = (handle: string) => Promise<number | null>;

export function liveSizeProbe(header: { name: string; value: string } | null): SizeProbe {
  return async (handle) => {
    const headers: Record<string, string> = { 'user-agent': USER_AGENT, accept: 'application/json' };
    if (header) headers[header.name] = header.value;
    await new Promise((r) => setTimeout(r, 600)); // polite pace: about 2 requests per second at most
    try {
      const res = await fetch(`${REAL_BASE_URL}/collections/${encodeURIComponent(handle)}/products.json?limit=${PAGE_SIZE}`, {
        headers, redirect: 'manual', signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { products?: unknown };
      return Array.isArray(body.products) ? body.products.length : null;
    } catch {
      return null;
    }
  };
}
