// The politeness and 429 policy of the Python client (audit/fetch/http.py), exercised with a fake transport and a
// fake clock: request counts, waits, messages, the evidence log and the redirects.
import fs from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { cachePath } from '@/lib/fetch/http-cache';
import { FetchError, NotFound, RATE_LIMIT_MESSAGE, RateLimited } from '@/lib/fetch/polite-client';
import { USER_AGENT } from '@/lib/fetch/fetch-config';
import { statusResponse, textResponse } from '../../helpers/http-fakes';
import { make, TMP } from './client-fixtures';

it('429, 429: two requests, one 15 s wait, RateLimited with the fixed message; the third call never reaches the network', async () => {
  const { client, clock, requests } = make(() => statusResponse(429));
  const msgs: string[] = [];
  client.notify = (m) => msgs.push(m);
  const first = client.getText('/a?page=2');
  await expect(first).rejects.toBeInstanceOf(RateLimited);
  await expect(first).rejects.toThrow(`${RATE_LIMIT_MESSAGE} (last page tried: /a)`);
  expect(requests.length).toBe(2);
  expect(clock.sleeps).toEqual([15]);
  expect(msgs).toEqual(['lovepop.com answered HTTP 429 (too many requests) on /a: slowing down, waiting 15s before retry 1/4']);
  expect(client.rateLimited).toBe(true);
  await expect(client.getText('/b')).rejects.toThrow(RATE_LIMIT_MESSAGE);
  expect(requests.length).toBe(2);
  expect(client.requestCount).toBe(2);
});

it('Retry-After wins over the 15 s default up to 60 s; garbage or an HTTP date falls back to 15 s', async () => {
  for (const [header, waited] of [['120', 60], ['30', 30], ['3', 15], ['Wed, 21 Oct 2026 07:28:00 GMT', 15], ['', 15], ['inf', 60], ['-5', 15]] as const) {
    const { client, clock } = make((_r, n) => (n === 1 ? statusResponse(429, { 'Retry-After': header }) : textResponse('ok')));
    expect(await client.getText('/x')).toBe('ok');
    expect(clock.sleeps, `Retry-After ${header}`).toEqual([waited]);
  }
});

it('after a 429 every request is spaced 2 s; bulk .json pages are 1.5 s apart even before any 429', async () => {
  const { client, clock } = make((_r, n) => (n === 1 ? statusResponse(429) : textResponse('ok')));
  await client.getText('/x');
  clock.sleeps.length = 0;
  await client.getText('/y');
  await client.getText('/z.json');
  expect(clock.sleeps).toEqual([2, 2]);

  const bulk = make(() => textResponse('{}'));
  await bulk.client.getText('/products.json?page=1');
  await bulk.client.getText('/products.json?page=2');
  await bulk.client.getText('/plain');
  expect(bulk.clock.sleeps).toEqual([1.5, 0.5]);
});

it('5xx: retries with backoff 2, 4, 8, 16 s then FetchError after five requests; Retry-After is honoured up to 60 s', async () => {
  const { client, clock, requests } = make(() => statusResponse(503));
  await expect(client.getText('/x')).rejects.toThrow('Giving up on https://shop.test/x after 5 attempts (HTTP 503)');
  expect(requests.length).toBe(5);
  expect(clock.sleeps).toEqual([2, 4, 8, 16]);

  const slow = make((_r, n) => (n === 1 ? statusResponse(502, { 'Retry-After': '120' }) : textResponse('ok')));
  await slow.client.getText('/x');
  expect(slow.clock.sleeps).toEqual([60]);
  const fast = make((_r, n) => (n === 1 ? statusResponse(500, { 'Retry-After': '1' }) : textResponse('ok')));
  await fast.client.getText('/x');
  expect(fast.clock.sleeps).toEqual([1]); // a 5xx may be retried sooner than its own default backoff
});

it('transport errors back off 2, 4, 8, 16, 32 s, then FetchError; any other exception is a bug and propagates', async () => {
  const net = make(() => { throw new TypeError('fetch failed'); });
  await expect(net.client.getText('/x')).rejects.toThrow('Giving up on https://shop.test/x after 5 attempts (TypeError: fetch failed)');
  expect(net.clock.sleeps).toEqual([2, 4, 8, 16, 32]);

  const timeout = make((_r, n) => { if (n === 1) throw new DOMException('timed out', 'TimeoutError'); return textResponse('ok'); });
  expect(await timeout.client.getText('/x')).toBe('ok');

  const bug = make(() => { throw new RangeError('boom'); });
  await expect(bug.client.getText('/x')).rejects.toThrow('boom');
  expect(bug.requests.length).toBe(1);
});

it('404 is NotFound at once, any other non-retry status is a FetchError at once', async () => {
  const a = make(() => statusResponse(404));
  await expect(a.client.getText('/gone')).rejects.toThrow(new NotFound('https://shop.test/gone'));
  expect(a.requests.length).toBe(1);
  const b = make(() => statusResponse(403));
  await expect(b.client.getText('/x')).rejects.toThrow(new FetchError('HTTP 403 for https://shop.test/x'));
  expect(b.requests.length).toBe(1);
  expect(await make(() => textResponse('')).client.getText('/empty')).toBe('');
});

it('follows redirects (relative and absolute) and gives up after 20', async () => {
  const hops = make((req, n) => (n === 1 ? statusResponse(301, { location: '/final' }) : n === 2 ? statusResponse(302, { location: 'https://shop.test/very-final?a=1' }) : textResponse(req.url)));
  expect(await hops.client.getText('/start')).toBe('https://shop.test/very-final?a=1');
  expect(hops.requests.length).toBe(3);
  const loop = make(() => statusResponse(302, { location: '/again' }), { maxRetries: 0 });
  await expect(loop.client.getText('/start')).rejects.toThrow('Too many redirects');
  expect(loop.requests.length).toBe(21);
});

it('serialises concurrent calls so the spacing holds', async () => {
  const { client, clock, requests } = make(() => textResponse('ok'));
  await Promise.all([client.getText('/a'), client.getText('/b'), client.getText('/c')]);
  expect(requests.map((r) => new URL(r.url).pathname)).toEqual(['/a', '/b', '/c']);
  expect(clock.sleeps).toEqual([0.5, 0.5]);
});

it('sends exactly the Python User-Agent and no browser header', async () => {
  expect(USER_AGENT).toBe('LovepopPDPAudit/0.1 (internal merchandising audit; read-only)');
  const { client, requests } = make(() => textResponse('ok'));
  await client.getText('/x');
  expect(requests[0]!.headers.get('user-agent')).toBe(USER_AGENT);
  expect([...requests[0]!.headers.keys()]).toEqual(['user-agent']);
  expect(requests[0]!.method).toBe('GET');
  expect(requests[0]!.signal).toBeInstanceOf(AbortSignal); // the 60 s timeout
});

it('writes one TSV evidence line per 429 with the Cloudflare headers and the body start, and never fails the request', async () => {
  const log = path.join(TMP, 'logs', 'rate_limits.log');
  const { client } = make(() => new Response("  <html>Error 1015 'rate limited'  ", { status: 429, headers: { server: 'cloudflare', 'cf-ray': 'abc-AMS', 'retry-after': '3' } }), { rateLimitLog: log });
  await expect(client.getText('/p?x=1')).rejects.toBeInstanceOf(RateLimited);
  const lines = fs.readFileSync(log, 'utf8').trimEnd().split('\n');
  expect(lines.length).toBe(2); // both 429 answers
  const [time, status, url, server, ray, retry, body] = lines[0]!.split('\t');
  expect(time).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
  expect([status, url, server, ray, retry, body]).toEqual(['HTTP 429', 'https://shop.test/p?x=1', 'server=cloudflare', 'cf-ray=abc-AMS', 'retry-after=3', `body="<html>Error 1015 'rate limited'"`]);

  const noHeaders = make(() => statusResponse(429), { rateLimitLog: log });
  await expect(noHeaders.client.getText('/q')).rejects.toBeInstanceOf(RateLimited);
  expect(fs.readFileSync(log, 'utf8').split('\n').find((l) => l.includes('/q'))).toContain('\tserver=None\tcf-ray=None\tretry-after=None\tbody=\'\'');

  const blocked = path.join(TMP, 'a-file');
  fs.writeFileSync(blocked, 'x');
  const unwritable = make(() => statusResponse(429), { rateLimitLog: path.join(blocked, 'sub', 'log') });
  await expect(unwritable.client.getText('/q')).rejects.toBeInstanceOf(RateLimited); // RateLimited, not an fs error
});

it('a client with a cache directory reuses a fresh entry, refetches a stale or unreadable one, and does not cache a 404', async () => {
  const cacheDir = fs.mkdtempSync(path.join(TMP, 'cache-'));
  const { client, requests } = make((_r, n) => (n === 1 ? statusResponse(404) : textResponse(`body ${n}`)), { cacheDir });
  await expect(client.getText('/p', { maxAge: 60 })).rejects.toBeInstanceOf(NotFound);
  expect(await client.getText('/p', { maxAge: 60 })).toBe('body 2');
  expect(await client.getText('/p', { maxAge: 60 })).toBe('body 2');
  expect(requests.length).toBe(2);
  const old = (Date.now() - 3600_000) / 1000;
  fs.utimesSync(cachePath(cacheDir, '/p'), old, old);
  expect(await client.getText('/p', { maxAge: 60 })).toBe('body 3'); // stale: fetched again and rewritten
  fs.writeFileSync(cachePath(cacheDir, '/p'), 'not gzip');
  expect(await client.getText('/p', { maxAge: 60 })).toBe('body 4'); // unreadable entry: a miss, not a crash
  expect(await client.getText('/p', { maxAge: 60 })).toBe('body 4');
});
