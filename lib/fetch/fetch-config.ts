// Paths and tunable settings of the fetch layer (Python `audit/config.py`).

import path from 'node:path';
import { getDataDir } from '@/lib/db/paths';

/** Storefront origin. Env LOVEPOP_BASE_URL overrides it (staging, local fake). */
export const DEFAULT_BASE_URL = 'https://www.lovepop.com';
export const baseUrl = (): string => process.env.LOVEPOP_BASE_URL?.trim() || DEFAULT_BASE_URL;

/** Sent as is on every storefront request: identifies the tool to IT. No browser header is faked. */
export const USER_AGENT = 'LovepopPDPAudit/0.1 (internal merchandising audit; read-only)';
export const MAX_REQUESTS_PER_SECOND = 2.0;

/**
 * Collection pages render their product grid from Constructor.io. The page HTML names the collection and the public
 * browser key; the key below is only the fallback when a page shows none (same value as Python `CONSTRUCTOR_KEY`).
 */
export const CONSTRUCTOR_URL = 'https://ac.cnstrc.com';
export const constructorKeyFallback = (): string => process.env.CONSTRUCTOR_KEY?.trim() || 'key_D53keJMnb9agdOxE';

/** How long fetched PDP HTML is reused before a rescan fetches it again (seconds). Short: Flash Sale badges change. */
export const PDP_HTML_MAX_AGE = 2 * 3600;

/** Same layout as the Python tool, so its cache can be copied in: `<data>/cache/http/<sha1[:2]>/<sha1>.gz`. */
export const httpCacheDir = (): string => path.join(getDataDir(), 'cache', 'http');
/** Evidence of every HTTP 429 for IT. */
export const rateLimitLogPath = (): string => path.join(getDataDir(), 'logs', 'rate_limits.log');

/** The optional Cloudflare bypass header IT issues: both env variables set, never logged, never cached. */
export interface SecretHeader {
  name: string;
  value: string;
}
export function secretHeaderFromEnv(env: Readonly<Record<string, string | undefined>> = process.env): SecretHeader | null {
  const name = env.CF_SECRET_HEADER_NAME?.trim();
  const value = env.CF_SECRET_HEADER_VALUE?.trim();
  return name && value ? { name, value } : null;
}
