// Port of tests/test_storefront.py: pagination, the 429 policy, retries, 404, cache, collection handles.
// httpx.MockTransport → an injected `fetch`; FakeClock → injected `sleep`/`clock` (lib/domain/injectables.ts).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, expect, it } from 'vitest';
import type { FetchLike } from '@/lib/domain/injectables';
import { FakeClock, jsonResponse, mockTransport, responses, statusResponse, textResponse } from '../../helpers/http-fakes';
import { openMemoryDb } from '../../helpers/memory-db';
import { portedModule } from '../../helpers/ported-module';
import { withPytestIds } from '../../helpers/pytest-ids';

const T = 'tests/test_storefront.py::';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-storefront-'));
afterAll(() => fs.rmSync(TMP, { recursive: true, force: true }));
const http = () => portedModule('lib/fetch/polite-client.ts');
const storefront = () => portedModule('lib/fetch/storefront.ts');

/** make_client(handler, tmp_path=None, clock=None); conftest sends 429 evidence to a temp log. */
async function makeClient(handler: FetchLike, cacheDir: string | null = null, clock = new FakeClock()) {
  const { PoliteClient } = await http();
  const client = new PoliteClient('https://shop.test', { fetch: handler, sleep: clock.sleep, clock: clock.now, cacheDir,
    rateLimitLog: path.join(TMP, 'rate_limits.log') });
  return [client, clock] as const;
}

it(`[py:${T}test_pagination_stops_on_short_page]`, async () => {
  const calls: string[] = [];
  const [client] = await makeClient(mockTransport((req, url) => {
    calls.push(req.url);
    const page = Number(url.searchParams.get('page'));
    const n = page === 1 ? 250 : 3;
    return jsonResponse({ products: Array.from({ length: n }, (_, i) => ({ handle: `h${page}-${i}` })) });
  }));
  const out = await new (await storefront()).Storefront(client).collectionProducts('xmas');
  expect(out.length).toBe(253);
  expect(calls.length).toBe(2);
  expect(calls[1]).toContain('/collections/xmas/products.json?limit=250&page=2');
});

it(`[py:${T}test_rate_limit_spaces_requests]`, async () => {
  const [client, clock] = await makeClient(() => textResponse('ok'));
  for (let i = 0; i < 3; i++) await client.getText('/a');
  expect(clock.sleeps).toEqual([0.5, 0.5]); // max 2 requests/second
});

it(`[py:${T}test_retry_on_429_then_success]`, async () => {
  const [client, clock] = await makeClient(responses(() => statusResponse(429, { 'Retry-After': '3' }), () => textResponse('fine')));
  expect(await client.getText('/x')).toBe('fine');
  expect(clock.sleeps).toEqual([15]); // at least 15 s after a 429, even when Retry-After says less
});

it(`[py:${T}test_429_slows_the_rest_of_the_job_and_json_pages_are_spaced]`, async () => {
  const [client, clock] = await makeClient(responses(() => statusResponse(429), () => textResponse('a'), () => textResponse('b'), () => textResponse('c')));
  await client.getText('/x');
  clock.sleeps.length = 0;
  await client.getText('/y');
  expect(clock.sleeps).toEqual([2.0]); // 2 s between requests after a 429 (was 0.5 s)

  const [client2, clock2] = await makeClient(() => textResponse('ok'));
  await client2.getText('/products.json?page=1');
  await client2.getText('/products.json?page=2');
  expect(clock2.sleeps).toEqual([1.5]); // bulk JSON pages: 1.5 s apart
});

it(`[py:${T}test_gives_up_after_retries]`, async () => {
  const { FetchError } = await http();
  const [client] = await makeClient(() => statusResponse(503));
  await expect(client.getText('/x')).rejects.toBeInstanceOf(FetchError);
});

it(`[py:${T}test_persistent_429_stops_everything_fast]`, async () => {
  // 2026-11-19: a season refresh crawled for 20+ minutes on one collection because every request retried a 429.
  const { RateLimited } = await http();
  const calls: string[] = [];
  const [client] = await makeClient((req) => {
    calls.push(req.url);
    return statusResponse(429, { 'Retry-After': '30' });
  });
  const msgs: string[] = [];
  client.notify = (m) => msgs.push(m);
  const first = client.getText('/a');
  await expect(first).rejects.toBeInstanceOf(RateLimited);
  await expect(first).rejects.toThrow(/30 minutes/);
  // 2026-11-20: every request during a Cloudflare block extends it → one wait, one retry, then stop
  expect(calls.length).toBe(2);
  expect(msgs.length).toBe(1);
  expect(msgs[0]).toContain('waiting 30s');
  await expect(client.getText('/b')).rejects.toBeInstanceOf(RateLimited); // no new request once the site has said "too many"
  expect(calls.length).toBe(2);
});

it(`[py:${T}test_rate_limit_stops_season_refresh_instead_of_skipping]`, async () => {
  const { RateLimited } = await http();
  const conn = openMemoryDb();
  const [client] = await makeClient(() => statusResponse(429));
  const { refreshMembers } = await portedModule('lib/scan/members.ts');
  await expect(refreshMembers(conn, new (await storefront()).Storefront(client), 'xmas')).rejects.toBeInstanceOf(RateLimited);
});

it(`[py:${T}test_404_raises_not_found]`, async () => {
  const { NotFound } = await http();
  const [client] = await makeClient(() => statusResponse(404));
  await expect(client.getText('/products/gone')).rejects.toBeInstanceOf(NotFound);
});

it(`[py:${T}test_cache_reused_within_max_age]`, async () => {
  const hits: number[] = [];
  const [client] = await makeClient(() => {
    hits.push(1);
    return textResponse('<html>pdp</html>');
  }, fs.mkdtempSync(path.join(TMP, 'cache-')));
  expect(await client.getText('/products/a', { maxAge: 3600 })).toBe('<html>pdp</html>');
  expect(await client.getText('/products/a', { maxAge: 3600 })).toBe('<html>pdp</html>');
  expect(hits.length).toBe(1);
  await client.getText('/products/a'); // no max_age: always fetch
  expect(hits.length).toBe(2);
});

it.each(withPytestIds(`${T}test_collection_handle_from`, [
  ['holiday-card-packs', 'holiday-card-packs'],
  ['https://www.lovepop.com/collections/holiday-card-packs', 'holiday-card-packs'],
  ['https://www.lovepop.com/collections/holiday-card-packs?sort_by=price#top', 'holiday-card-packs'],
  ['www.lovepop.com/collections/plushpop-plush-pop-up-greeting-cards/', 'plushpop-plush-pop-up-greeting-cards'],
] as const))('%s', async (_id, ref, handle) => {
  expect((await storefront()).collectionHandleFrom(ref)).toBe(handle);
});
