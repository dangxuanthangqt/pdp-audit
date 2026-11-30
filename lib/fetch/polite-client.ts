// A polite HTTP client for the live storefront: rate limit, retries with backoff, a small disk cache and the 429
// policy of the Python tool (`audit/fetch/http.py`), branch for branch.
//
// 429 policy (Cloudflare in front of lovepop.com, 2026-11-20: every request during a block extends it): log the
// answer, slow down for the rest of the job, wait once as asked (Retry-After wins, 15 s minimum, 60 s maximum),
// retry once, then throw RateLimited and refuse every later request without touching the network.

import { defaultFetch } from '@/lib/domain/injectables';
import type { ClockFn, FetchLike, NotifyFn, SleepFn } from '@/lib/domain/injectables';
import { pyFormatFixed } from '@/lib/py-compat/py-number-format';
import { baseUrl, httpCacheDir, MAX_REQUESTS_PER_SECOND, rateLimitLogPath, resolveSecretHeader, USER_AGENT } from './fetch-config';
import type { SecretHeader } from './fetch-config';
import { readCache, writeCache } from './http-cache';
import { FetchError, InvalidRequestPath, NotFound, RATE_LIMIT_MESSAGE, RateLimited } from './http-errors';
import { logBlock } from './rate-limit-log';
import { isValidPath, redirectTarget, sameOrigin, TransportFailure } from './request-guards';
import { isTransportError, pyMax, pyMin, retryAfterSeconds } from './retry-math';

export { FetchError, NotFound, RATE_LIMIT_MESSAGE, RateLimited };

const RETRY_STATUSES = new Set([429, 500, 502, 503, 504]);
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const MAX_REDIRECTS = 20;
/** Seconds between bulk .json pages. */
export const JSON_LIST_INTERVAL = 1.5;
/** Seconds between any requests once the site has answered 429. */
export const SLOW_INTERVAL = 2.0;
/** Seconds to wait after a 429 without Retry-After (Retry-After wins, up to 60 s). */
export const RATE_LIMIT_WAIT = 15;
/** Retries after a 429; more retries only extend the block. */
export const RATE_LIMIT_RETRIES = 1;

export interface PoliteClientOptions {
  fetch?: FetchLike;
  sleep?: SleepFn;
  clock?: ClockFn;
  /** null = no HTTP cache; default `<data>/cache/http`. */
  cacheDir?: string | null;
  maxRetries?: number;
  maxRps?: number;
  userAgent?: string;
  /** 429 evidence file; null = do not write; default `<data>/logs/rate_limits.log`. */
  rateLimitLog?: string | null;
  /** Per request, milliseconds (Python timeout=60). */
  timeoutMs?: number;
  /** Sent only to the storefront origin. Default: env CF_SECRET_HEADER_NAME/VALUE, when this client talks to it. */
  secretHeader?: SecretHeader | null;
}

interface HttpResult {
  status: number;
  headers: Headers;
  text: string;
}

const realSleep: SleepFn = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));
const realClock: ClockFn = () => performance.now() / 1000;

export class PoliteClient {
  /** Messages while waiting on a 429. */
  notify: NotifyFn | null = null;
  private count = 0;
  private limited = false;
  private minInterval: number;
  private lastRequest: number | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly base: string;
  private readonly doFetch: FetchLike;
  private readonly sleep: SleepFn;
  private readonly clock: ClockFn;
  private readonly cacheDir: string | null;
  private readonly maxRetries: number;
  private readonly userAgent: string;
  private readonly logFile: string | null;
  private readonly timeoutMs: number;
  private readonly secret: SecretHeader | null;

  constructor(baseUrlArg: string = baseUrl(), opts: PoliteClientOptions = {}) {
    this.base = baseUrlArg.replace(/\/+$/, '');
    new URL(this.base); // a malformed base fails here, once, instead of inside every request
    this.doFetch = opts.fetch ?? defaultFetch;
    this.sleep = opts.sleep ?? realSleep;
    this.clock = opts.clock ?? realClock;
    this.minInterval = 1 / (opts.maxRps ?? MAX_REQUESTS_PER_SECOND);
    this.cacheDir = opts.cacheDir === undefined ? httpCacheDir() : opts.cacheDir;
    this.maxRetries = opts.maxRetries ?? 4;
    this.userAgent = opts.userAgent ?? USER_AGENT;
    this.logFile = opts.rateLimitLog === undefined ? rateLimitLogPath() : opts.rateLimitLog;
    this.timeoutMs = opts.timeoutMs ?? 60_000;
    this.secret = resolveSecretHeader(opts.secretHeader, this.base);
  }

  get requestCount(): number {
    return this.count;
  }

  /** Set after giving up on a 429: later requests fail at once. */
  get rateLimited(): boolean {
    return this.limited;
  }

  /** GET base + path. Returns the cached text when younger than `maxAge` seconds. Requests run one at a time. */
  async getText(path: string, opts: { maxAge?: number | null } = {}): Promise<string> {
    if (!isValidPath(path)) throw new InvalidRequestPath();
    const cached = readCache(this.cacheDir, path, opts.maxAge ?? null);
    if (cached !== null) return cached;
    const run = this.queue.then(() => this.fetchText(path));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async throttle(path: string): Promise<void> {
    let interval = this.minInterval;
    if (path.includes('.json')) interval = Math.max(interval, JSON_LIST_INTERVAL); // bulk pages are limited first
    if (this.lastRequest !== null) {
      const wait = interval - (this.clock() - this.lastRequest);
      if (wait > 0) await this.sleep(wait);
    }
    this.lastRequest = this.clock();
  }

  private async fetchText(path: string): Promise<string> {
    const url = this.base + path;
    if (this.limited) throw new RateLimited(RATE_LIMIT_MESSAGE);
    let lastError: string | null = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      await this.throttle(path);
      this.count++;
      let r: HttpResult;
      try {
        r = await this.send(url);
      } catch (e) {
        if (!(e instanceof TransportFailure)) throw e; // a bug or a config error: never retried, never rewritten
        lastError = e.message;
        await this.sleep(pyMin(60, 2 ** (attempt + 1)));
        continue;
      }
      if (r.status === 200) {
        writeCache(this.cacheDir, path, r.text);
        return r.text;
      }
      if (r.status === 404) throw new NotFound(url);
      if (!RETRY_STATUSES.has(r.status)) throw new FetchError(`HTTP ${r.status} for ${url}`);
      lastError = `HTTP ${r.status}`;
      let fallback: number;
      if (r.status === 429) {
        await logBlock(this.logFile, { url, ...r, body: r.text });
        this.minInterval = Math.max(this.minInterval, SLOW_INTERVAL);
        if (attempt >= RATE_LIMIT_RETRIES) break;
        fallback = RATE_LIMIT_WAIT;
      } else {
        fallback = 2 ** (attempt + 1);
      }
      const delay = pyMin(60, pyMax(retryAfterSeconds(r.headers, fallback), r.status === 429 ? fallback : 0));
      if (attempt < this.maxRetries) {
        this.notify?.(
          `lovepop.com answered ${lastError} (too many requests) on ${path.split('?')[0]}: slowing down, ` +
            `waiting ${pyFormatFixed(delay, 0)}s before retry ${attempt + 1}/${this.maxRetries}`,
        );
        await this.sleep(delay);
      }
    }
    if (lastError === 'HTTP 429') {
      this.limited = true;
      throw new RateLimited(`${RATE_LIMIT_MESSAGE} (last page tried: ${path.split('?')[0]})`);
    }
    throw new FetchError(`Giving up on ${url} after ${this.maxRetries + 1} attempts (${lastError})`);
  }

  /** The request for one hop; built before the transport is touched, so a failure here is never taken for a network error. */
  private buildRequest(url: string): Request {
    const headers = new Headers({ 'User-Agent': this.userAgent });
    if (this.secret && sameOrigin(url, this.base)) headers.set(this.secret.name, this.secret.value);
    return new Request(url, { headers, redirect: 'manual', signal: AbortSignal.timeout(this.timeoutMs) });
  }

  /**
   * One GET with redirects followed by hand: the secret header is dropped when a redirect leaves the storefront.
   * Only the transport call and the body read can fail with TransportFailure (the one error the retry loop retries).
   */
  private async send(startUrl: string): Promise<HttpResult> {
    let url = startUrl;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const request = this.buildRequest(url);
      let res: Response;
      try {
        res = await this.doFetch(request);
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
}
