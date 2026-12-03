// Paths and tunable settings of the fetch layer (Python `audit/config.py`).

import path from 'node:path';
import { getDataDir } from '@/lib/db/paths';
import { sameOrigin } from './request-guards';

/** Storefront origin. Env LOVEPOP_BASE_URL overrides it (staging, local fake). */
export const DEFAULT_BASE_URL = 'https://www.lovepop.com';
export const baseUrl = (): string => process.env.LOVEPOP_BASE_URL?.trim() || DEFAULT_BASE_URL;

/** Sent as is on every storefront request: identifies the tool to IT. No browser header is faked. */
export const USER_AGENT = 'LovepopPDPAudit/0.1 (internal merchandising audit; read-only)';
export const MAX_REQUESTS_PER_SECOND = 2.0;

/**
 * Collection pages render their product grid from Constructor.io. The page HTML names the collection and the public
 * browser key; the key below is only the fallback when a page shows none (same value as Python `CONSTRUCTOR_KEY`).
 * Env CONSTRUCTOR_URL moves the origin (a local stub for a scan or an E2E run without network); it is read when this module loads.
 */
export const CONSTRUCTOR_URL = process.env.CONSTRUCTOR_URL?.trim() || 'https://ac.cnstrc.com';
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

/**
 * The secret header is unusable. The message names the setting, never its value: this error reaches job errors, the
 * database and the UI, and the value is a credential. Not a FetchError: it is configuration, so nothing retries it.
 */
export class SecretHeaderConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SecretHeaderConfigError';
  }
}

const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]{1,128}$/; // RFC 9110 token
const HEADER_VALUE = /^[\x21-\x7e](?:[\x20-\x7e]{0,1022}[\x21-\x7e])?$/; // visible ASCII, inner spaces, no edge spaces

/** Loopback hosts, where a plain-http test double may receive the secret. `hostname` as `new URL()` gives it. */
const isLoopbackHost = (hostname: string): boolean =>
  hostname === 'localhost' || hostname === '[::1]' || /^127(?:\.\d{1,3}){3}$/.test(hostname);

/** Check the header the way a server will read it, with errors that say which setting is wrong and nothing more. */
export function validateSecretHeader(header: SecretHeader): SecretHeader {
  if (!HEADER_NAME.test(header.name)) {
    throw new SecretHeaderConfigError('CF_SECRET_HEADER_NAME is not a valid HTTP header name (letters, digits and !#$%&\'*+-.^_`|~ only).');
  }
  if (!HEADER_VALUE.test(header.value)) {
    throw new SecretHeaderConfigError('CF_SECRET_HEADER_VALUE is not a valid HTTP header value (printable ASCII, at most 1024 characters, no line breaks).');
  }
  return header;
}

/** The secret goes to the storefront over https; plain http is allowed only to a loopback test double. */
export function assertSecretTransportSafe(baseUrlArg: string, header: SecretHeader | null): void {
  if (!header) return;
  const url = new URL(baseUrlArg);
  if (url.protocol !== 'https:' && !isLoopbackHost(url.hostname)) {
    throw new SecretHeaderConfigError('The Cloudflare secret header is only sent over https (plain http is allowed to localhost only).');
  }
}

/** Env CF_SECRET_HEADER_NAME / _VALUE. Null when either is empty; throws SecretHeaderConfigError when set but invalid. */
export function secretHeaderFromEnv(env: Readonly<Record<string, string | undefined>> = process.env): SecretHeader | null {
  const name = env.CF_SECRET_HEADER_NAME?.trim();
  const value = env.CF_SECRET_HEADER_VALUE?.trim();
  return name && value ? validateSecretHeader({ name, value }) : null;
}

/** The secret a client for `base` sends: the explicit option, else the env one when `base` is the storefront. Validated. */
export function resolveSecretHeader(explicit: SecretHeader | null | undefined, base: string): SecretHeader | null {
  const secret = explicit !== undefined ? explicit : sameOrigin(base, baseUrl()) ? secretHeaderFromEnv() : null;
  const valid = secret && validateSecretHeader(secret);
  assertSecretTransportSafe(base, valid);
  return valid;
}
