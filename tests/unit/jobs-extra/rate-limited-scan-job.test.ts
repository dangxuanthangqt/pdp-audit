// A 429 in the middle of a scan job: the job ends `failed` with the Python message, what was read before stays saved,
// the previous check results stay (the UI keeps showing them). Each job builds its own storefront, so the next job is
// not refused by the previous job's "limited" flag (follow-up group C).
import { describe, expect, it } from 'vitest';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import type { DbHandle } from '@/lib/db/client';
import { PoliteClient, RATE_LIMIT_MESSAGE } from '@/lib/fetch/polite-client';
import { Storefront } from '@/lib/fetch/storefront';
import { loadOdoo } from '@/lib/scan/odoo-load';
import { createWorker } from '@/worker/index';
import { makeScanJob } from '@/worker/jobs/scan';
import { FakeOdoo, ODOO, PDP_FLASH, PDP_PLAIN, shopProduct } from '../../helpers/builders';
import { jsonResponse, mockTransport, noSleep, statusResponse, textResponse } from '../../helpers/http-fakes';
import { exec, one, openMemoryDb, scalar } from '../../helpers/memory-db';
import { testJobDeps } from '../scan-extra/migrated-db-fixture';

const PAGE_NO_GRID = '<html><collection-controller data-collection-handle="c"></collection-controller></html>';

function site() {
  const state = { blockB: false, titleA: 'A', clients: [] as PoliteClient[] };
  const transport = mockTransport((_req, url) => {
    const p = url.pathname;
    if (p === '/collections/c') return textResponse(PAGE_NO_GRID);
    if (p === '/collections/c/products.json') {
      return jsonResponse({ products: [{ ...shopProduct('a', 'LP1'), title: state.titleA }, shopProduct('b', 'VB2'), shopProduct('d', 'SUB')] });
    }
    if (p === '/products/b') return state.blockB ? statusResponse(429) : textResponse(PDP_FLASH);
    if (p.startsWith('/products/')) return textResponse(PDP_PLAIN);
    return statusResponse(404);
  });
  const storefront = () => {
    const client = new PoliteClient('https://shop.test', { fetch: transport, sleep: noSleep, cacheDir: null, rateLimitLog: null });
    state.clients.push(client);
    return new Storefront(client, new PoliteClient('https://cio.test', { fetch: () => statusResponse(500), sleep: noSleep, cacheDir: null, rateLimitLog: null, maxRetries: 0 }));
  };
  return { state, storefront };
}

async function scanJob(h: DbHandle, storefront: () => Storefront) {
  const id = enqueueJob(h.db, { type: 'scan', payload: { handle: 'c', offline: false, gridId: null, fetchPdp: true, only: null } });
  await createWorker({ handle: h, handlers: { scan: makeScanJob(testJobDeps(storefront)) }, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }).tick();
  return getJob(h.db, id)!;
}

describe('HTTP 429 in the middle of a scan job', () => {
  it('fails with the Python message, keeps what was read and the previous results; the next job runs normally', async () => {
    const h = openMemoryDb();
    await loadOdoo(h, new FakeOdoo(ODOO));
    exec(h, "INSERT INTO collections(handle, title) VALUES('c', 'C')");
    const { state, storefront } = site();

    expect(await scanJob(h, storefront)).toMatchObject({ status: 'done', error: null });
    expect(scalar(h, 'SELECT COUNT(*) FROM check_results')).toBe(3 * 17);
    const resultsBefore = scalar(h, "SELECT group_concat(handle || check_item || status, ',') FROM check_results");

    state.blockB = true;
    state.titleA = 'A New Title';
    exec(h, "UPDATE products SET html_fetched_at='2026-01-01T00:00:00' WHERE handle IN ('a', 'd')");
    const limited = await scanJob(h, storefront);
    expect(limited.status).toBe('failed');
    expect(limited.error!.startsWith(RATE_LIMIT_MESSAGE)).toBe(true);
    expect(limited.error).toContain('(last page tried: /products/b)');
    expect(state.clients[1]!.rateLimited).toBe(true);
    expect(one(h, "SELECT title FROM products WHERE handle='a'")!.title).toBe('A New Title'); // the list read before the 429 is saved
    expect(one(h, "SELECT html_fetched_at FROM products WHERE handle='a'")!.html_fetched_at).not.toBe('2026-01-01T00:00:00'); // PDP a read
    expect(one(h, "SELECT html_fetched_at FROM products WHERE handle='d'")!.html_fetched_at).toBe('2026-01-01T00:00:00'); // stopped before d
    expect(scalar(h, "SELECT group_concat(handle || check_item || status, ',') FROM check_results")).toBe(resultsBefore);

    state.blockB = false;
    expect(await scanJob(h, storefront)).toMatchObject({ status: 'done', error: null }); // a new client: no inherited block
    expect(state.clients).toHaveLength(3);
    expect(state.clients[2]!.rateLimited).toBe(false);
  });
});
