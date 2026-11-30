// Hardening of the polite client: the Cloudflare secret never reaches an error or a log, configuration errors are not
// network errors (no retries), only real network failures are retried, paths stay on the storefront host.
import { afterEach, expect, it, vi } from 'vitest';
import { secretHeaderFromEnv, SecretHeaderConfigError } from '@/lib/fetch/fetch-config';
import { FetchError, PoliteClient } from '@/lib/fetch/polite-client';
import { isTransportError } from '@/lib/fetch/retry-math';
import { statusResponse, textResponse } from '../../helpers/http-fakes';
import { make } from './client-fixtures';

const SECRET = 'S3CR3T-VALUE';
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** Everything an error can show a human or a log: name, message, stack, cause chain. */
function everythingOf(e: unknown): string {
  const parts: string[] = [];
  for (let cur: unknown = e, depth = 0; cur !== undefined && depth < 5; depth++) {
    if (cur instanceof Error) {
      parts.push(cur.name, cur.message, cur.stack ?? '');
      cur = cur.cause;
    } else {
      parts.push(String(cur));
      break;
    }
  }
  return parts.join('\n');
}

const BAD_VALUES = [`${SECRET}\nInjected: 1`, `${SECRET}é`, `${SECRET}\u0000`, `${SECRET}\rx`];
const BAD_NAMES = ['X Audit', 'X:Audit', 'X-Au\ndit', 'X-é', '(x)'];

it('rejects an invalid secret header at config load with a generic error that never echoes the value', () => {
  for (const value of BAD_VALUES) {
    let err: unknown;
    try {
      secretHeaderFromEnv({ CF_SECRET_HEADER_NAME: 'X-Audit-Pass', CF_SECRET_HEADER_VALUE: value });
    } catch (e) {
      err = e;
    }
    expect(err, JSON.stringify(value)).toBeInstanceOf(SecretHeaderConfigError);
    expect(everythingOf(err)).not.toContain('S3CR3T');
    expect((err as Error).message).toContain('CF_SECRET_HEADER_VALUE');
  }
  for (const name of BAD_NAMES) {
    const run = () => secretHeaderFromEnv({ CF_SECRET_HEADER_NAME: name, CF_SECRET_HEADER_VALUE: SECRET });
    expect(run, JSON.stringify(name)).toThrow(SecretHeaderConfigError);
    try {
      run();
    } catch (e) {
      expect(everythingOf(e)).not.toContain('S3CR3T');
      expect((e as Error).message).toContain('CF_SECRET_HEADER_NAME');
    }
  }
  expect(secretHeaderFromEnv({ CF_SECRET_HEADER_NAME: 'X-Audit_Pass.1', CF_SECRET_HEADER_VALUE: 'tok en/+=;' })).toEqual({ name: 'X-Audit_Pass.1', value: 'tok en/+=;' });
});

it('a client built with an invalid secret (option or env) throws at construction, before any request, and leaks nothing', async () => {
  const seen: Request[] = [];
  const logs = ['log', 'info', 'warn', 'error', 'debug'].map((m) => vi.spyOn(console, m as 'log').mockImplementation(() => undefined));
  for (const value of BAD_VALUES) {
    let err: unknown;
    try {
      new PoliteClient('https://shop.test', { fetch: (r) => (seen.push(r), textResponse('ok')), secretHeader: { name: 'X-Audit-Pass', value } });
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(SecretHeaderConfigError);
    expect(err).not.toBeInstanceOf(FetchError);
    expect(everythingOf(err)).not.toContain('S3CR3T');
  }
  vi.stubEnv('LOVEPOP_BASE_URL', 'https://shop.test');
  vi.stubEnv('CF_SECRET_HEADER_NAME', 'X-Audit-Pass');
  vi.stubEnv('CF_SECRET_HEADER_VALUE', BAD_VALUES[0]!);
  expect(() => new PoliteClient()).toThrow(SecretHeaderConfigError);
  expect(seen).toEqual([]);
  for (const spy of logs) expect(JSON.stringify(spy.mock.calls)).not.toContain('S3CR3T');
});

it('refuses to send the secret over plain http to a non-loopback host; loopback and https are fine', async () => {
  const secret = { name: 'X-Audit-Pass', value: SECRET };
  const build = (base: string) => new PoliteClient(base, { fetch: () => textResponse('ok'), secretHeader: secret, cacheDir: null, rateLimitLog: null });
  for (const base of ['http://www.lovepop.com', 'http://shop.test:8080', 'http://10.0.0.5']) {
    let err: unknown;
    try {
      build(base);
    } catch (e) {
      err = e;
    }
    expect(err, base).toBeInstanceOf(SecretHeaderConfigError);
    expect((err as Error).message).toMatch(/https/);
    expect(everythingOf(err)).not.toContain('S3CR3T');
  }
  for (const base of ['http://127.0.0.1:9', 'http://localhost:3000', 'http://[::1]:9', 'https://shop.test']) expect(() => build(base), base).not.toThrow();
  // no secret, no restriction: a plain http staging fake works without one
  expect(() => new PoliteClient('http://shop.test', { fetch: () => textResponse('ok'), secretHeader: null, cacheDir: null, rateLimitLog: null })).not.toThrow();
});

it('only real network failures are transport errors', () => {
  expect(isTransportError(new TypeError('fetch failed'))).toBe(true);
  expect(isTransportError(new TypeError('something', { cause: Object.assign(new Error('connect'), { code: 'ECONNREFUSED' }) }))).toBe(true);
  expect(isTransportError(new DOMException('timed out', 'TimeoutError'))).toBe(true);
  expect(isTransportError(new DOMException('aborted', 'AbortError'))).toBe(true);
  expect(isTransportError(new TypeError('Invalid URL'))).toBe(false);
  expect(isTransportError(new TypeError(`Headers.append: "${SECRET}" is an invalid header value`))).toBe(false);
  expect(isTransportError(new RangeError('boom'))).toBe(false);
  expect(isTransportError(new Error('fetch failed'))).toBe(false);
  expect(isTransportError('fetch failed')).toBe(false);
});

it('a TypeError that is not a network failure is a bug: one request, no backoff, no retry, no "Giving up" rewrite', async () => {
  const bug = make(() => {
    throw new TypeError('Invalid URL');
  });
  await expect(bug.client.getText('/x')).rejects.toThrow('Invalid URL');
  expect(bug.requests.length).toBe(1);
  expect(bug.clock.sleeps).toEqual([]);
});

it('builds the URL and headers outside the retry loop: a bad base URL fails at once and is never retried', async () => {
  const seen: Request[] = [];
  expect(() => new PoliteClient('not a url', { fetch: (r) => (seen.push(r), textResponse('ok')), cacheDir: null, rateLimitLog: null })).toThrow();
  // an origin that parses but cannot be requested: the failure comes from request construction, not from the network
  const sleeps: number[] = [];
  const client = new PoliteClient('https://shop.test', { fetch: (r) => (seen.push(r), textResponse('ok')), sleep: (s) => void sleeps.push(s), cacheDir: null, rateLimitLog: null });
  await expect(client.getText('/bad\npath')).rejects.toThrow();
  expect(seen).toEqual([]);
  expect(sleeps).toEqual([]);
});

it('getText requires a path that starts with "/" and holds no control characters', async () => {
  const c = make(() => textResponse('ok'));
  for (const path of ['', 'x', 'https://evil.test/x', '@evil.test/x', '?a=1', '/ok\r\nX-Injected: 1']) {
    await expect(c.client.getText(path), JSON.stringify(path)).rejects.toThrow(/path/i);
  }
  expect(c.requests).toEqual([]);
  expect(await c.client.getText('/ok?x=1')).toBe('ok');
});

it('a 5xx / network error is still retried and the secret is still sent on every attempt', async () => {
  const c = make((_r, n) => (n < 3 ? statusResponse(503) : textResponse('ok')), { secretHeader: { name: 'X-Audit-Pass', value: SECRET } });
  expect(await c.client.getText('/x')).toBe('ok');
  expect(c.requests.map((r) => r.headers.get('x-audit-pass'))).toEqual([SECRET, SECRET, SECRET]);
});
