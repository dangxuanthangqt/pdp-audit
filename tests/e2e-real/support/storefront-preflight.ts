// One read-only GET of a collection page before the run: is lovepop.com answering us, or blocking us (HTTP 429 /
// Cloudflare challenge)? Same User-Agent and the same optional Cloudflare header as the app, so the answer is what the
// app would see. Never retried: every try during a block makes the block last longer. The header value is never printed.

import { USER_AGENT } from '@/lib/fetch/fetch-config';
import { REAL_BASE_URL, REAL_ENV } from './real-run-paths';

export type PreflightResult = { ok: true; status: number } | { ok: false; status: number | null; reason: string };

const CHALLENGE = /cf-chl|just a moment|attention required/i;

export async function preflightStorefront(handle: string, header: { name: string; value: string } | null): Promise<PreflightResult> {
  // E2E_REAL_PREFLIGHT_URL: manual tests only (a loopback server answering 429), documented in docs/dev-setup.md.
  const url = process.env[REAL_ENV.preflightUrl]?.trim() || `${REAL_BASE_URL}/collections/${handle}`;
  const headers: Record<string, string> = { 'user-agent': USER_AGENT, accept: 'text/html' };
  if (header) headers[header.name] = header.value;
  let res: Response;
  try {
    res = await fetch(url, { headers, redirect: 'manual', signal: AbortSignal.timeout(20_000) });
  } catch (e) {
    return { ok: false, status: null, reason: `no network or lovepop.com unreachable (${e instanceof Error ? e.message : String(e)})` };
  }
  if (res.status === 429) return { ok: false, status: 429, reason: 'lovepop.com answered HTTP 429 (too many requests)' };
  const body = res.status >= 300 && res.status < 400 ? '' : (await res.text()).slice(0, 20_000);
  const mitigated = res.headers.get('cf-mitigated') === 'challenge' || CHALLENGE.test(body);
  if (mitigated) return { ok: false, status: res.status, reason: `Cloudflare is showing a challenge page (HTTP ${res.status})` };
  if (res.status >= 400) return { ok: false, status: res.status, reason: `lovepop.com answered HTTP ${res.status}` };
  return { ok: true, status: res.status };
}
