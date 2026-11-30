// The optional Cloudflare secret header (IT issues it): sent to the storefront only, never logged or cached.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { baseUrl, DEFAULT_BASE_URL, secretHeaderFromEnv } from '@/lib/fetch/fetch-config';
import { PoliteClient } from '@/lib/fetch/polite-client';
import { statusResponse, textResponse } from '../../helpers/http-fakes';
import { make, TMP } from './client-fixtures';

afterEach(() => vi.unstubAllEnvs());

it('adds the Cloudflare secret header to the storefront only, and never writes it to the log', async () => {
  const secret = { name: 'X-Audit-Pass', value: 'S3CR3T-VALUE' };
  const log = path.join(TMP, 'secret.log');
  const { client, requests } = make((_r, n) => (n === 1 ? statusResponse(429) : textResponse('ok')), { secretHeader: secret, rateLimitLog: log });
  await client.getText('/x');
  expect(requests.map((r) => r.headers.get('x-audit-pass'))).toEqual(['S3CR3T-VALUE', 'S3CR3T-VALUE']);
  expect(fs.readFileSync(log, 'utf8')).not.toContain('S3CR3T');

  const none = make(() => textResponse('ok'), { secretHeader: null });
  await none.client.getText('/x');
  expect(none.requests[0]!.headers.get('x-audit-pass')).toBeNull();

  // a redirect that leaves the storefront does not carry it
  const leave = make((_r, n) => (n === 1 ? statusResponse(302, { location: 'https://cdn.other.test/y' }) : n === 2 ? statusResponse(302, { location: 'https://shop.test/back' }) : textResponse('ok')), { secretHeader: secret });
  await leave.client.getText('/x');
  expect(leave.requests.map((r) => r.headers.get('x-audit-pass'))).toEqual(['S3CR3T-VALUE', null, 'S3CR3T-VALUE']);
});

it('reads the secret header from env only when both variables have a value, and only for the storefront origin', async () => {
  expect(secretHeaderFromEnv({})).toBeNull();
  expect(secretHeaderFromEnv({ CF_SECRET_HEADER_NAME: 'X-A', CF_SECRET_HEADER_VALUE: '' })).toBeNull();
  expect(secretHeaderFromEnv({ CF_SECRET_HEADER_NAME: '', CF_SECRET_HEADER_VALUE: 'v' })).toBeNull();
  expect(secretHeaderFromEnv({ CF_SECRET_HEADER_NAME: ' X-A ', CF_SECRET_HEADER_VALUE: ' v ' })).toEqual({ name: 'X-A', value: 'v' });

  vi.stubEnv('CF_SECRET_HEADER_NAME', 'X-Audit-Pass');
  vi.stubEnv('CF_SECRET_HEADER_VALUE', 'envvalue');
  const send = async (base: string): Promise<string | null> => {
    const seen: Request[] = [];
    const c = new PoliteClient(base, { fetch: (r) => (seen.push(r), textResponse('ok')), sleep: () => undefined, cacheDir: null, rateLimitLog: null });
    await c.getText('/x');
    return seen[0]!.headers.get('x-audit-pass');
  };
  expect(await send(DEFAULT_BASE_URL)).toBe('envvalue');
  expect(await send('https://ac.cnstrc.com')).toBeNull(); // Constructor.io never gets it
  vi.stubEnv('CF_SECRET_HEADER_VALUE', '');
  expect(await send(DEFAULT_BASE_URL)).toBeNull();
});

it('LOVEPOP_BASE_URL overrides the default storefront', () => {
  expect(baseUrl()).toBe(DEFAULT_BASE_URL);
  vi.stubEnv('LOVEPOP_BASE_URL', 'http://127.0.0.1:9');
  expect(baseUrl()).toBe('http://127.0.0.1:9');
});

