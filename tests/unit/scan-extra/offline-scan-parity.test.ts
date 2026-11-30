// Success criterion of phase 05: an OFFLINE scan job of a migrated collection makes 0 requests to lovepop.com (counted
// at the transport) and its check results equal the Python golden rows.
//   sample  always: the 111 committed products; the checks run with the committed catalog context (the 111-product
//           database cannot rebuild Python's catalog-wide peer and title indexes by itself)
//   full    when tests/fixtures/golden/large/ exists: all 8,257 products and 19,199 Odoo rows in the database, the job's
//           own checkers built from it, compared with the golden rows of the scanned products
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getJob, enqueueJob } from '@/lib/db/jobs-repo';
import type { DbHandle } from '@/lib/db/client';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { PythonTypes } from '@/lib/py-compat/py-types';
import { checkCollection, type CheckRun } from '@/lib/scan/check-collection';
import { createWorker } from '@/worker/index';
import { makeScanJob } from '@/worker/jobs/scan';
import { GOLDEN_DIR } from '../../helpers/golden-fixtures';
import { openMemoryDb, scalar } from '../../helpers/memory-db';
import { compareRows, readGoldenRows, rowKey, toParityRow, type ParityRow } from '../../parity/compare-rows';
import { hasLargeFixtures, largeFile, readJsonl, sampleCheckers, type ProductInputRow, type SampleContext } from '../../parity/run-parity';
import { buildMigratedDb, countingStorefront, testJobDeps } from './migrated-db-fixture';

const COLLECTION = 'holiday-card-packs';

async function offlineScanJob(h: DbHandle, grid: string[]) {
  const { sf, seen } = countingStorefront(grid);
  const id = enqueueJob(h.db, { type: 'scan', payload: { handle: COLLECTION, offline: true, gridId: null, fetchPdp: true, only: null } });
  await createWorker({ handle: h, handlers: { scan: makeScanJob(testJobDeps(() => sf)) }, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }).tick();
  return { job: getJob(h.db, id)!, seen };
}

const rowsOf = (run: CheckRun): ParityRow[] =>
  [...run.price, ...run.name, ...run.desc].flatMap(([p, rs]) => rs.map((r) => toParityRow(p.handle, r)));

function expectParity(rows: ParityRow[], goldenFile: string, handles: ReadonlySet<string>) {
  const golden = new Map([...readGoldenRows(goldenFile)].filter(([, r]) => handles.has(r.handle)));
  const outcome = compareRows(golden, rows);
  expect(outcome.missing).toEqual([]);
  expect(outcome.extra).toEqual([]);
  expect(outcome.diffs.slice(0, 5)).toEqual([]);
  expect(outcome.compared).toBe(handles.size * 17);
}

describe('offline scan of a migrated collection', () => {
  it('sample: 0 lovepop.com requests, every product listed and checked, results equal Python', async () => {
    const inputs = readJsonl<ProductInputRow>(path.join(GOLDEN_DIR, 'product-inputs-sample.jsonl'));
    const odoo = new Map<string, OdooProduct>();
    for (const r of inputs) if (r.sku && r.odoo) odoo.set(r.sku, r.odoo);
    const h = openMemoryDb();
    await buildMigratedDb(h, inputs.map((r) => r.product), [...odoo], '2026-11-17T14:21:17');
    const grid = inputs.map((r) => r.handle);

    const { job, seen } = await offlineScanJob(h, grid);
    expect(job.error).toBeNull();
    expect(job.status).toBe('done');
    expect(seen.shop).toEqual([]); // not one request to the storefront
    expect(seen.constructor.length).toBe(1);
    const result = job.result as { storefront_requests: number; summary: { products: number; gridError: string }; check: { checked: number } };
    expect(result.storefront_requests).toBe(0);
    expect(result.summary.products).toBe(grid.length);
    expect(result.summary.gridError).toContain('Read offline');
    expect(result.check.checked).toBe(grid.length);
    expect(scalar(h, 'SELECT COUNT(*) FROM check_results')).toBe(grid.length * 17);

    const ctx = JSON.parse(fs.readFileSync(path.join(GOLDEN_DIR, 'check-context-sample.json'), 'utf8')) as SampleContext;
    const run = await checkCollection(h, COLLECTION, undefined, { checkers: sampleCheckers(ctx) });
    expectParity(rowsOf(run), path.join(GOLDEN_DIR, 'check-results-sample.jsonl'), new Set(grid));
  });

  it.skipIf(!hasLargeFixtures())('full golden set: the job checks with indexes built from the database, equal to Python', async () => {
    const inputs = readJsonl<ProductInputRow>(largeFile('product-inputs.jsonl'));
    const odoo = readJsonl<{ sku: string; product: OdooProduct; python_types: PythonTypes }>(largeFile('odoo-parse.jsonl'))
      .map((r) => [r.sku, r.product, r.python_types] as [string, OdooProduct, PythonTypes]);
    const stats = JSON.parse(fs.readFileSync(largeFile('index-stats.json'), 'utf8')) as { catalog_refreshed_at: string | null };
    const h = openMemoryDb();
    await buildMigratedDb(h, inputs.map((r) => r.product), odoo, stats.catalog_refreshed_at);
    const sample = readJsonl<ProductInputRow>(path.join(GOLDEN_DIR, 'product-inputs-sample.jsonl')).map((r) => r.handle);

    const { job, seen } = await offlineScanJob(h, sample);
    expect(job.status).toBe('done');
    expect(seen.shop).toEqual([]);
    const run = await checkCollection(h, COLLECTION); // the same database-built checkers the job used
    const rows = rowsOf(run);
    expectParity(rows, largeFile('check-results.jsonl'), new Set(sample));
    const stored = new Map((h.sqlite.prepare('SELECT handle, check_item, status, reason FROM check_results').all() as ParityRow[])
      .map((r) => [rowKey(r.handle, r.check_item), `${r.status}|${r.reason}`]));
    for (const r of rows) expect(stored.get(rowKey(r.handle, r.check_item)), `${r.handle} ${r.check_item}`).toBe(`${r.status}|${r.reason}`);
  }, 180_000);
});
