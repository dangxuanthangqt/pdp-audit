// The phase 05 job handlers end to end through the worker, on fakes only: the rule guard of checking jobs (decision W4),
// check on an unscanned collection, the catalog job and its failed-refresh guard, the season, holidays and
// check-access jobs.
import { describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import type { Storefront } from '@/lib/fetch/storefront';
import type { JobDeps } from '@/lib/jobs/job-deps';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { loadOdoo } from '@/lib/scan/odoo-load';
import { RuleProvider } from '@/lib/season/holiday-providers';
import { handlers as registry, type HandlerRegistry } from '@/worker/handler-registry';
import { createWorker } from '@/worker/index';
import { makeCatalogJob } from '@/worker/jobs/catalog';
import { makeCheckAccessJob } from '@/worker/jobs/check-access';
import { makeHolidaysJob } from '@/worker/jobs/holidays';
import { makeCheckJob, makeScanJob } from '@/worker/jobs/scan';
import { makeSeasonJob } from '@/worker/jobs/season';
import { brokenProfileSource } from '../../fixtures/rules-standard/broken-unit';
import { FakeOdoo, ODOO, shopProduct } from '../../helpers/builders';
import { textResponse } from '../../helpers/http-fakes';
import { getMeta, openMemoryDb, scalar, setMeta } from '../../helpers/memory-db';
import { freshCatalog, seasonStorefront, seed } from '../season/season-test-setup';
import { countingStorefront, testJobDeps } from '../scan-extra/migrated-db-fixture';

async function run(h: DbHandle, type: string, payload: unknown, handlers: HandlerRegistry) {
  const id = enqueueJob(h.db, { type, payload });
  await createWorker({ handle: h, handlers, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }).tick();
  return getJob(h.db, id)!;
}

const brokenRules: JobDeps['loadRules'] = () => loadAllRules({ source: brokenProfileSource() });

it('every phase 05 job type has a registered handler', () => {
  for (const t of ['catalog', 'scan', 'check', 'season', 'holidays', 'check-access', 'odoo-load']) expect(registry[t as keyof typeof registry], t).toBeTypeOf('function');
});

describe('checking jobs refuse to run on invalid rules (W4)', () => {
  it.each([
    ['scan', { handle: 'c' }, makeScanJob],
    ['check', { handle: 'c' }, makeCheckJob],
    ['season', { occasion: 'Christmas' }, makeSeasonJob],
  ] as const)('%s fails naming the broken unit and field, before any request', async (type, payload, make) => {
    const h = openMemoryDb();
    let storefronts = 0;
    const deps = testJobDeps(() => { storefronts++; return countingStorefront([]).sf; }, { loadRules: brokenRules });
    const job = await run(h, type, payload, { [type]: make(deps) });
    expect(job.status).toBe('failed');
    expect(job.error).toBe(
      'The rule files have errors; fix them before running checks:\nproduct-types/lovepop-card › price.prices.non_license: expected a price: a number, { old, new }, "not-sold" or "unknown"',
    );
    expect(storefronts).toBe(0);
  });
});

it('check refuses a collection that was never scanned (Python cmd_check)', async () => {
  const h = openMemoryDb();
  const job = await run(h, 'check', { handle: 'xmas' }, { check: makeCheckJob(testJobDeps(() => countingStorefront([]).sf)) });
  expect(job).toMatchObject({ status: 'failed', error: "Collection 'xmas' has not been scanned yet. Run: scan -c xmas" });
});

describe('catalog job', () => {
  const shopWith = (productsBody: unknown) => () => {
    const { sf } = countingStorefront([]);
    const client = sf.client as unknown as { getText: (p: string) => Promise<string> };
    client.getText = async (p: string) => {
      if (p.startsWith('/collections.json')) return JSON.stringify({ collections: [{ handle: 'xmas', title: 'Christmas', id: 1, products_count: 3 }] });
      if (p === '/') return '<a href="/collections/xmas">X</a>';
      if (p.startsWith('/products.json')) return JSON.stringify(productsBody);
      throw new Error(`unexpected ${p}`);
    };
    return sf;
  };

  it('refreshes collections, home-page links and the catalog index, then loads Odoo and counts products not in it', async () => {
    const h = openMemoryDb();
    await loadOdoo(h, new FakeOdoo(ODOO));
    const job = await run(h, 'catalog', { collectionsOnly: false }, { catalog: makeCatalogJob(testJobDeps(shopWith({ products: [shopProduct('a', 'LP1'), shopProduct('z', 'ZZ9')] }))) });
    expect(job.status).toBe('done');
    expect(job.result).toMatchObject({ message: 'Catalog index: 2 products', collections: 1, products: 2, not_in_odoo: 1 });
    expect(scalar(h, "SELECT on_site FROM collections WHERE handle='xmas'")).toBe(1);
  });

  it('a storefront answer without products fails the job and keeps catalog_refreshed_at', async () => {
    const h = openMemoryDb();
    setMeta(h, 'catalog_refreshed_at', '2026-11-01T08:00:00');
    const job = await run(h, 'catalog', {}, { catalog: makeCatalogJob(testJobDeps(shopWith({}))) });
    expect(job).toMatchObject({ status: 'failed', error: 'The storefront answered without a product list: the catalog index was not refreshed.' });
    expect(getMeta(h, 'catalog_refreshed_at')).toBe('2026-11-01T08:00:00');
  });
});

it('season job: the light refresh of one occasion, and an unknown occasion is refused', async () => {
  const h = seed();
  freshCatalog(h);
  const paths: string[] = [];
  const sf = await seasonStorefront(paths);
  const deps = testJobDeps(() => sf as unknown as Storefront);
  const job = await run(h, 'season', { occasion: 'Christmas' }, { season: makeSeasonJob(deps) });
  expect(job.error).toBeNull();
  expect(job.result).toMatchObject({ part_b: 2, pdp_fetched: 0, collections: 1 });
  expect((job.result as { message: string }).message).toBe('0 of 1 collection lists re-read, 2 products not in any Christmas collection checked (0 PDP pages opened for the Flash Sale badge)');
  expect(paths.filter((p) => p.startsWith('/products/'))).toEqual([]);
  expect((await run(h, 'season', { occasion: 'Diwali-ish' }, { season: makeSeasonJob(deps) })).error).toBe('Unknown occasion: Diwali-ish');
});

it('holidays job: asks every provider for last, this and next year', async () => {
  const h = openMemoryDb();
  const deps = testJobDeps(() => countingStorefront([]).sf, { today: () => '2026-11-30', holidayProviders: () => [new RuleProvider()] });
  const job = await run(h, 'holidays', {}, { holidays: makeHolidaysJob(deps) });
  expect(job.status).toBe('done');
  expect((job.result as { message: string }).message).toMatch(/^\d+ holiday dates$/);
  expect(scalar(h, 'SELECT COUNT(DISTINCT year) FROM holidays')).toBe(3);
});

describe('check-access job', () => {
  const access = (platform: NodeJS.Platform, run: JobDeps['access']['run']): JobDeps['access'] => ({
    platform, run, fetch: () => textResponse('Too many', 429, { server: 'cloudflare', 'retry-after': '30' }),
  });

  it('one request from the tool, one from curl, and the age of the Odoo export', async () => {
    const h = openMemoryDb();
    setMeta(h, 'odoo_source_date', '2026-11-11T10:00:00');
    const calls: string[][] = [];
    const deps = testJobDeps(() => countingStorefront([]).sf, {
      today: () => '2026-11-30',
      access: access('darwin', async (file, args) => { calls.push([file, ...args]); return { stdout: 'HTTP/2 200\r\nserver: cloudflare\r\n\r\n', stderr: '' }; }),
    });
    const job = await run(h, 'check-access', {}, { 'check-access': makeCheckAccessJob(deps) });
    const lines = (job.result as { lines: string[] }).lines;
    expect(lines).toContain('   Tool (Node fetch):  HTTP 429   server=cloudflare   retry-after=30');
    expect(lines).toContain('   Response body: Too many');
    expect(lines).toContain('   curl, same UA:        HTTP 200   server=cloudflare');
    expect(lines.some((l) => l.startsWith('   → 19 days old.'))).toBe(true);
    expect(calls[0]!.slice(0, 1)).toEqual(['curl']);
  });

  it('Windows uses PowerShell; a client that cannot run is reported, not thrown', async () => {
    const h = openMemoryDb();
    const calls: string[] = [];
    const deps = testJobDeps(() => countingStorefront([]).sf, { access: access('win32', async (file) => { calls.push(file); throw new Error('not found'); }) });
    const job = await run(h, 'check-access', {}, { 'check-access': makeCheckAccessJob(deps) });
    expect(job.status).toBe('done');
    expect(calls).toEqual(['powershell']);
    expect((job.result as { lines: string[] }).lines).toContain('   PowerShell, same UA:  could not run (not found)');
  });
});
