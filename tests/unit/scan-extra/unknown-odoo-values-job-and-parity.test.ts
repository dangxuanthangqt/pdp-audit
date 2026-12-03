// The odoo-load job reports new Odoo values in both branches (upload, current export) as data (`unknownValues` ≤ 50,
// `unknownValuesTotal`; the sentence is built by the UI), adds a warning when the rules are blocked, and the recorder
// changes nothing else: odoo_products, every other table and the check results are identical with it on or off.
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDbHandle, type DbHandle } from '@/lib/db/client';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import type { JobDeps } from '@/lib/jobs/job-deps';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import { createOdooValuesRecorder } from '@/lib/odoo-values/record-unknown-odoo-values';
import { loadAllRules, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import { RULES_STALE, WHOLE_RULES_UNIT } from '@/lib/rules/rule-issue';
import { loadOdoo } from '@/lib/scan/odoo-load';
import { ensureOdooLoaded } from '@/lib/scan/odoo-sources';
import { uploadsDir } from '@/lib/scan/odoo-upload-paths';
import { createWorker } from '@/worker/index';
import { makeOdooLoadJob } from '@/worker/jobs/odoo-load';
import { makeMembersJob } from '@/worker/jobs/members';
import { makeCheckJob } from '@/worker/jobs/scan';
import { GOLDEN_DIR } from '../../helpers/golden-fixtures';
import { FakeOdoo } from '../../helpers/builders';
import { all, openMemoryDb, tmpPathFixture } from '../../helpers/memory-db';
import { readJsonl, type ProductInputRow } from '../../parity/run-parity';
import { writeExport } from '../sources-extra/xlsx-helper';
import { countingStorefront, insertPythonProduct, recordsSource, testJobDeps } from './migrated-db-fixture';

const tmp = tmpPathFixture();
beforeEach(() => void tmp.useAppDb());
const active = { shopify_status: 'Active', sales_channels: 'Online Store', product_configuration: 'Lovepop Card' };

async function runJob(payload: unknown, deps: JobDeps) {
  const h = getDbHandle();
  const id = enqueueJob(h.db, { type: 'odoo-load', payload });
  await createWorker({ handle: h, handlers: { 'odoo-load': makeOdooLoadJob(deps) }, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }).tick();
  return getJob(h.db, id)!;
}

async function upload(name: string, rows: Record<string, string>[]) {
  fs.mkdirSync(uploadsDir(), { recursive: true });
  await writeExport(path.join(uploadsDir(), name), rows);
  return { force: false, upload: { storedPath: `odoo/uploads/${name}`, originalName: name, uploadedAt: '2026-12-01T10:00:00' } };
}

const deps = (over: Partial<JobDeps> = {}) => testJobDeps(() => countingStorefront([]).sf, over);

describe('odoo-load job result', () => {
  it('upload branch: baseline first, then the new values as data', async () => {
    const first = await runJob(await upload('a.xlsx', [{ record_id: '1', sku: 'LP1', ...active }]), deps());
    expect(first.result).toMatchObject({ unknownValues: [], unknownValuesTotal: 0 });
    const second = await runJob(await upload('b.xlsx', [{ record_id: '1', sku: 'LP1', ...active }, { record_id: '2', sku: 'LP2', ...active, license_name: 'Bluey' }]), deps());
    expect(second.status).toBe('done');
    expect(second.result).toMatchObject({ unknownValues: [{ field: 'license_name', value: 'Bluey', products: 1 }], unknownValuesTotal: 1, warnings: [] });
  });

  it('current-export branch: the same fields; blocked rules add a warning and record nothing', async () => {
    const drop = tmp.tmpPath();
    await writeExport(path.join(drop, 'Product_product.template_2026-11-01.xlsx'), [{ record_id: '1', sku: 'LP1', ...active }]);
    expect((await runJob({ force: false }, deps({ odooDropDir: drop }))).result).toMatchObject({ unknownValues: [], unknownValuesTotal: 0 });
    await writeExport(path.join(drop, 'Product_product.template_2026-11-02.xlsx'), [{ record_id: '1', sku: 'LP1', ...active, category: 'Plushpop' }]);
    const stale = { severity: 'error' as const, code: RULES_STALE, unit: WHOLE_RULES_UNIT, path: '', message: 'm' };
    const staleRules = (): LoadRulesResult => ({ ...loadAllRules(), ok: false, rules: undefined, errors: [stale], issues: [stale] });
    const blocked = await runJob({ force: false }, deps({ odooDropDir: drop, loadRules: staleRules }));
    expect(blocked.result).toMatchObject({ unknownValues: [], unknownValuesTotal: 0, warnings: [expect.stringContaining('RULES_STALE')] });
    const caughtUp = await runJob({ force: false }, deps({ odooDropDir: drop }));
    expect(caughtUp.result).toMatchObject({ load: { reloaded: false }, unknownValues: [{ field: 'category', value: 'Plushpop', products: 1 }], unknownValuesTotal: 1 });
  });
});

it('a new file another job loads first (no recorder) never hides its new values: the odoo-load job reports them', async () => {
  const h = getDbHandle();
  await loadOdoo(h, new FakeOdoo({ A1: { sku: 'A1', ...active, license_name: 'Disney' } }, 'before-the-feature.xlsx')); // no baseline yet
  const drop = tmp.tmpPath();
  await writeExport(path.join(drop, 'Product_product.template_2026-11-02.xlsx'), [
    { record_id: '1', sku: 'A1', ...active, license_name: 'Disney' }, { record_id: '2', sku: 'B1', ...active, license_name: 'Bluey' },
  ]);
  expect((await ensureOdooLoaded(h, { dropDir: drop }))?.reloaded).toBe(true); // as the scan, season, catalog, image-prepare jobs load
  const job = await runJob({ force: false }, deps({ odooDropDir: drop }));
  expect(job.result).toMatchObject({ load: { reloaded: false }, unknownValues: [{ field: 'license_name', value: 'Bluey', products: 1 }], unknownValuesTotal: 1 });
  expect(all(h, "SELECT value, status, ack_source FROM odoo_known_values WHERE field = 'license_name' ORDER BY value")).toEqual([
    { value: 'Bluey', status: 'new', ack_source: null }, { value: 'Disney', status: 'acknowledged', ack_source: 'baseline' },
  ]);
});

const tables = (h: DbHandle) =>
  (all(h, "SELECT name FROM sqlite_master WHERE type='table' AND name NOT IN ('odoo_known_values', 'jobs') ORDER BY name").map((r) => r.name as string));
/**
 * Every row of every table but odoo_known_values and the jobs queue, without the clock: `*_at` columns and `*_at` meta
 * keys hold the time of the run (two databases built one after the other may straddle a second), `odoo_values_for` is
 * the recorder's own key.
 */
function dump(h: DbHandle) {
  const clockless = (r: Record<string, unknown>) => Object.fromEntries(Object.entries(r).filter(([k]) => !k.endsWith('_at')));
  const kept = (t: string, r: Record<string, unknown>) => t !== 'meta' || !(String(r.key).endsWith('_at') || r.key === 'odoo_values_for');
  return Object.fromEntries(tables(h).map((t) => [t, all(h, `SELECT * FROM "${t}"`).filter((r) => kept(t, r)).map(clockless)]));
}

it('odoo_products, every other table and the check results are identical with the recorder on or off', async () => {
  const inputs = readJsonl<ProductInputRow>(path.join(GOLDEN_DIR, 'product-inputs-sample.jsonl'));
  const odoo = new Map<string, OdooProduct>();
  for (const r of inputs) if (r.sku && r.odoo) odoo.set(r.sku, r.odoo);
  const records = [...odoo] as [string, OdooProduct][];
  const build = async (withRecorder: boolean) => {
    const h = openMemoryDb();
    const hook = () => (withRecorder ? createOdooValuesRecorder().hook : undefined);
    await loadOdoo(h, recordsSource(records.slice(0, 20), 'first.xlsx'), { recordValues: hook() }); // baseline
    await loadOdoo(h, recordsSource(records, 'second.xlsx'), { recordValues: hook() }); // new values recorded
    h.db.transaction((tx) => inputs.forEach((r) => insertPythonProduct(tx, r.product)));
    const jobDeps = testJobDeps(() => countingStorefront(inputs.map((r) => r.handle)).sf);
    const worker = createWorker({ handle: h, handlers: { members: makeMembersJob(jobDeps), check: makeCheckJob(jobDeps) }, pollMs: 5, heartbeatMs: 60_000, log: () => undefined });
    for (const type of ['members', 'check'] as const) { // the list from the grid, then the checks over it
      const id = enqueueJob(h.db, { type, payload: { handle: 'holiday-card-packs' } });
      await worker.tick();
      expect(getJob(h.db, id)).toMatchObject({ status: 'done', error: null });
    }
    return h;
  };
  const on = await build(true);
  const off = await build(false);
  expect(all(on, "SELECT COUNT(*) AS n FROM odoo_known_values WHERE status = 'new'")[0]!.n).toBeGreaterThan(0);
  expect(all(off, 'SELECT COUNT(*) AS n FROM odoo_known_values')[0]!.n).toBe(0);
  expect(all(on, 'SELECT COUNT(*) AS n FROM check_results')[0]!.n).toBe(inputs.length * 17);
  expect(dump(on)).toEqual(dump(off));
}, 60_000);
