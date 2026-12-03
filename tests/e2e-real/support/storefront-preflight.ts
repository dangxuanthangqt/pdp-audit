// One read-only GET of a collection page before the run: is lovepop.com answering us, or blocking us (HTTP 429 /
// Cloudflare challenge)? Same User-Agent and the same optional Cloudflare header as the app, so the answer is what the
// app would see. Never retried: every try during a block makes the block last longer. The header value is never printed:
// an error text is never copied into the reason (a client may echo a header it refuses), only the error code is.

import { assertSecretTransportSafe, USER_AGENT } from '@/lib/fetch/fetch-config';
import { REAL_BASE_URL, REAL_ENV } from './real-run-paths';

export type PreflightResult = { ok: true; status: number } | { ok: false; status: number | null; reason: string };

const CHALLENGE = /cf-chl|just a moment|attention required/i;
const LOOPBACK_HOST = /^(?:localhost|127(?:\.\d{1,3}){3}|\[::1\])$/;

/** The failure code of a fetch error (ECONNREFUSED, UND_ERR_...), never its text. */
export function fetchFailureCode(e: unknown): string {
  const cause = e instanceof Error ? (e as { cause?: unknown }).cause : undefined;
  const code = (cause as { code?: unknown } | undefined)?.code ?? (e as { code?: unknown } | undefined)?.code;
  return typeof code === 'string' ? code : e instanceof Error ? e.name : 'unknown error';
}

/**
 * The URL asked. E2E_REAL_PREFLIGHT_URL (manual tests of the block handling) may name this machine only: any other host
 * would be a place to send the Cloudflare header to, and a way to skip the real site's answer.
 */
function preflightUrl(handle: string): string {
  const override = process.env[REAL_ENV.preflightUrl]?.trim();
  if (!override) return `${REAL_BASE_URL}/collections/${handle}`;
  const url = new URL(override);
  if (!LOOPBACK_HOST.test(url.hostname)) {
    throw new Error(`${REAL_ENV.preflightUrl} may only name this machine (localhost, 127.x.x.x or [::1]), got host "${url.hostname}"`);
  }
  return url.href;
}

export async function preflightStorefront(handle: string, header: { name: string; value: string } | null): Promise<PreflightResult> {
  const url = preflightUrl(handle);
  assertSecretTransportSafe(url, header);
  const headers: Record<string, string> = { 'user-agent': USER_AGENT, accept: 'text/html' };
  if (header) headers[header.name] = header.value;
  let res: Response;
  try {
    res = await fetch(url, { headers, redirect: 'manual', signal: AbortSignal.timeout(20_000) });
  } catch (e) {
    return { ok: false, status: null, reason: `no network or lovepop.com unreachable (${fetchFailureCode(e)})` };
  }
  if (res.status === 429) return { ok: false, status: 429, reason: 'lovepop.com answered HTTP 429 (too many requests)' };
  const body = res.status >= 300 && res.status < 400 ? '' : (await res.text()).slice(0, 20_000);
  const mitigated = res.headers.get('cf-mitigated') === 'challenge' || CHALLENGE.test(body);
  if (mitigated) return { ok: false, status: res.status, reason: `Cloudflare is showing a challenge page (HTTP ${res.status})` };
  if (res.status >= 300) return { ok: false, status: res.status, reason: `lovepop.com answered HTTP ${res.status} (a collection page is expected to answer 200)` };
  return { ok: true, status: res.status };
}
