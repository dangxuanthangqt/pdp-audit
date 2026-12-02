// Job `members`: the product list of one collection, read from the Constructor grid + the local catalog, without marking the
// collection scanned, opening any product page or running a check. Plus its API contract and the collection page's reader.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadCollectionMembers } from '@/components/features/collection-detail/load-collection-members';
import { closeDb, getDbHandle, type DbHandle } from '@/lib/db/client';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import { JobRequest } from '@/lib/jobs/job-types';
import { PoliteClient } from '@/lib/fetch/polite-client';
import { Storefront } from '@/lib/fetch/storefront';
import { createWorker } from '@/worker/index';
import { makeMembersJob } from '@/worker/jobs/members';
import { exec, one, openMemoryDb, scalar } from '../../helpers/memory-db';
import { jsonResponse, mockTransport, noSleep, statusResponse, textResponse } from '../../helpers/http-fakes';
import { countingStorefront, testJobDeps } from '../scan-extra/migrated-db-fixture';

const product = (h: DbHandle, handle: string, title: string, sku: string | null, price: number, available: number) =>
  exec(h, 'INSERT INTO products(handle, sku, title, price, available, product_type, last_seen_at) VALUES(?,?,?,?,?,?,?)',
    handle, sku, title, price, available, 'Card', '2026-11-12T09:00:00');

async function runMembers(h: DbHandle, grid: readonly string[], payload: unknown = { handle: 'xmas' }) {
  const fake = countingStorefront(grid);
  const id = enqueueJob(h.db, { type: 'members', payload });
  await createWorker({
    handle: h, handlers: { members: makeMembersJob(testJobDeps(() => fake.sf)) }, pollMs: 5, heartbeatMs: 60_000, log: () => undefined,
  }).tick();
  return { job: getJob(h.db, id)!, seen: fake.seen };
}

describe('job members', () => {
  it('stores the collection list in grid order, leaves it not scanned, and sends nothing to lovepop.com', async () => {
    const h = openMemoryDb();
    product(h, 'tree', 'Tree Pop-Up', 'LP3', 13, 1);
    product(h, 'penguin', 'Holiday Penguin', 'LP1', 19, 0);
    const { job, seen } = await runMembers(h, ['penguin', 'tree', 'not-in-catalog']);
    expect(job.status).toBe('done');
    expect((job.result as { message: string }).message).toBe("Collection 'xmas': 2 products listed; 1 not in the site products yet");
    expect(seen.shop).toEqual([]);
    expect(seen.constructor.length).toBeGreaterThan(0);
    const rows = h.sqlite.prepare("SELECT handle, source FROM collection_products WHERE collection='xmas' ORDER BY position").all();
    expect(rows).toEqual([{ handle: 'penguin', source: 'grid' }, { handle: 'tree', source: 'grid' }]);
    const col = one(h, "SELECT last_scanned_at, members_refreshed_at, product_count, grid_error FROM collections WHERE handle='xmas'")!;
    expect(col.last_scanned_at).toBeNull();
    expect(col.members_refreshed_at).toBeTruthy();
    expect(col.product_count).toBe(2);
    expect(col.grid_error).toBeNull();
    expect(scalar(h, 'SELECT count(*) FROM check_results')).toBe(0);
  });

  it('fails with a clear line when the site products were never read', async () => {
    const { job } = await runMembers(openMemoryDb(), ['tree']);
    expect(job).toMatchObject({ status: 'failed', error: 'The site products have not been read yet: run "Refresh site products" first.' });
  });
});

/** Constructor knows the collection only as `cid` (the handle is `xmas`); the collection page names that id. */
function storefrontWithIdOtherThanHandle(cid: string, pageHtml: string) {
  const seen = { pages: 0, ids: [] as string[] };
  const opts = { sleep: noSleep, cacheDir: null, rateLimitLog: null, maxRetries: 0 };
  const shop = new PoliteClient('https://shop.test', {
    ...opts, fetch: mockTransport(() => { seen.pages++; return textResponse(pageHtml); }),
  });
  const cio = new PoliteClient('https://cio.test', {
    ...opts,
    fetch: mockTransport((_req, url) => {
      const id = decodeURIComponent(url.pathname.split('/').pop() ?? '');
      seen.ids.push(id);
      if (id !== cid) return statusResponse(404);
      return jsonResponse({ response: { results: [{ value: 'tree', data: { id: '1', url: '/products/tree' } }], total_num_results: 1 } });
    }),
  });
  return { sf: new Storefront(shop, cio), seen };
}
const gridPage = (cid: string) => `<collection-controller data-constructor-collection-id="${cid}" data-constructor-collection-enable="true"></collection-controller>`;

async function runWith(h: DbHandle, sf: Storefront) {
  const id = enqueueJob(h.db, { type: 'members', payload: { handle: 'xmas' } });
  await createWorker({ handlers: { members: makeMembersJob(testJobDeps(() => sf)) }, handle: h, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }).tick();
  return getJob(h.db, id)!;
}

describe('job members: a collection whose Constructor id is not its handle', () => {
  it('tries the handle, then reads the id off the collection page once and lists the products', async () => {
    const h = openMemoryDb();
    product(h, 'tree', 'Tree Pop-Up', 'LP3', 13, 1);
    const { sf, seen } = storefrontWithIdOtherThanHandle('xmas-cards', gridPage('xmas-cards'));
    const job = await runWith(h, sf);
    expect(job.status).toBe('done');
    expect(seen.ids).toEqual(['xmas', 'xmas-cards']);
    expect(seen.pages).toBe(1);
    expect(scalar(h, "SELECT constructor_id FROM collections WHERE handle='xmas'")).toBe('xmas-cards');
    expect(scalar(h, "SELECT count(*) FROM collection_products WHERE collection='xmas'")).toBe(1);
  });

  it('uses the stored id straight away, without touching the collection page', async () => {
    const h = openMemoryDb();
    product(h, 'tree', 'Tree Pop-Up', 'LP3', 13, 1);
    exec(h, "INSERT INTO collections(handle, constructor_id) VALUES('xmas','xmas-cards')");
    const { sf, seen } = storefrontWithIdOtherThanHandle('xmas-cards', gridPage('xmas-cards'));
    expect((await runWith(h, sf)).status).toBe('done');
    expect(seen.ids).toEqual(['xmas-cards']);
    expect(seen.pages).toBe(0);
  });

  it('fails with a clear line when the collection page has no product grid', async () => {
    const h = openMemoryDb();
    product(h, 'tree', 'Tree Pop-Up', 'LP3', 13, 1);
    const { sf } = storefrontWithIdOtherThanHandle('xmas-cards', '<html></html>');
    expect(await runWith(h, sf)).toMatchObject({ status: 'failed', error: "The collection page of 'xmas' has no product grid, so its list cannot be read here." });
  });
});

describe('POST /api/jobs contract for members', () => {
  it('takes a handle (and an optional Constructor id) and refuses anything else', () => {
    expect(JobRequest.parse({ type: 'members', payload: { handle: 'xmas' } })).toEqual({ type: 'members', payload: { handle: 'xmas', gridId: null } });
    expect(JobRequest.safeParse({ type: 'members', payload: { handle: 'a/b' } }).success).toBe(false);
    expect(JobRequest.safeParse({ type: 'members', payload: { handle: 'xmas', fetchPdp: true } }).success).toBe(false);
  });
});

describe('loadCollectionMembers', () => {
  let dataDir = '';
  const env = { ...process.env };
  beforeEach(() => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-collection-members-'));
    process.env.PDP_DATA_DIR = dataDir;
  });
  afterEach(() => {
    closeDb();
    fs.rmSync(dataDir, { recursive: true, force: true });
    process.env = { ...env };
  });

  it('is an empty list before the list was read, then the stored products in collection order', async () => {
    expect(await loadCollectionMembers('xmas')).toEqual({ state: 'ok', data: { rows: [], read_at: null } });
    const h = getDbHandle();
    product(h, 'tree', 'Tree Pop-Up', 'LP3', 13, 1);
    product(h, 'penguin', 'Holiday Penguin', 'LP1', 19, 0);
    exec(h, "INSERT INTO collections(handle, members_refreshed_at) VALUES('xmas','2026-11-12T10:00:00')");
    exec(h, "INSERT INTO collection_products(collection, handle, position, source) VALUES('xmas','penguin',0,'grid'),('xmas','tree',1,'grid')");
    const r = await loadCollectionMembers('xmas');
    if (r.state !== 'ok') throw new Error('not ok');
    expect(r.data.read_at).toBe('2026-11-12T10:00:00');
    expect(r.data.rows.map((x) => [x.handle, x.available])).toEqual([['penguin', false], ['tree', true]]);
  });

  it('is not_found for a malformed handle', async () => {
    expect(await loadCollectionMembers('a/b')).toEqual({ state: 'not_found' });
  });
});
