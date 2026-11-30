// A worker that dies mid-job (killed, out of memory on an archive that lies about its size) leaves its job `running`.
// The next worker fails it once ("worker restarted") and never claims it again; new jobs run. A death while LOADING an
// Odoo file leaves a marker, so that file is refused instead of crashing every following job.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import { odooImports } from '@/lib/db/schema/odoo';
import { ODOO_LOADING_KEY } from '@/lib/scan/odoo-load';
import { CRASH_REASON, CRASHED_KEY, ensureOdooLoaded, OdooLoadRefused } from '@/lib/scan/odoo-sources';
import { createWorker } from '@/worker/index';
import { getMeta, openMemoryDb, setMeta } from '../../helpers/memory-db';
import { useTempDb } from '../db/helpers/temp-db';
import { writeExport } from '../sources-extra/xlsx-helper';

const until = async (check: () => boolean, what: string, ms = 30_000) => {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 50));
  }
};

describe('worker killed mid-job', () => {
  const temp = useTempDb();
  it('the old job ends failed "worker restarted", is never claimed again, and a new job runs', async () => {
    const dir = temp.newDir();
    const file = path.join(dir, 'pdp-audit.db');
    const h = temp.adopt(openDatabase(file));
    const stuck = enqueueJob(h.db, { type: 'noop', payload: { sleepMs: 60_000 } });
    const child = spawn(process.execPath, ['--import', 'tsx', path.join(process.cwd(), 'worker', 'main.ts')], {
      env: { ...process.env, PDP_DATA_DIR: dir }, stdio: 'ignore',
    });
    const exited = new Promise((r) => child.on('close', r));
    await until(() => getJob(h.db, stuck)?.status === 'running', 'the child worker to claim the job');
    child.kill('SIGKILL'); // no handler runs: like an out-of-memory kill
    await exited;
    expect(getJob(h.db, stuck)?.status).toBe('running');

    const next = enqueueJob(h.db, { type: 'noop' });
    const worker = createWorker({ handle: h, pollMs: 5, heartbeatMs: 50, log: () => undefined });
    const running = worker.start(); // takes over the dead pid's lock, recovers once, then polls
    await until(() => getJob(h.db, next)?.status === 'done', 'the new job');
    for (let i = 0; i < 3; i++) expect(await worker.tick()).toBe(false); // nothing left: the failed job is not claimable
    worker.stop();
    await running;
    expect(getJob(h.db, stuck)).toMatchObject({ status: 'failed', error: 'worker restarted' });
  }, 60_000);
});

describe('a worker that died while loading an Odoo file', () => {
  const temp = useTempDb();
  const active = { shopify_status: 'Active', sales_channels: 'Online Store' };

  it('rejects that upload and falls back to the previous valid one without loading it again', async () => {
    const h = openMemoryDb();
    const envBefore = process.env.PDP_DATA_DIR;
    process.env.PDP_DATA_DIR = temp.newDir();
    try {
    const dir = path.join(process.env.PDP_DATA_DIR, 'odoo', 'uploads');
    fs.mkdirSync(dir, { recursive: true });
    await writeExport(path.join(dir, 'a.xlsx'), [{ record_id: '1', sku: 'LP1', ...active }]);
    await writeExport(path.join(dir, 'b.xlsx'), [{ record_id: '1', sku: 'LP2', ...active }]);
    const row = (name: string) => ({ storedPath: `odoo/uploads/${name}`, originalName: name, uploadedAt: '2026-11-30T10:00:00', status: 'valid' as const });
    h.db.insert(odooImports).values([row('a.xlsx'), row('b.xlsx')]).run();
    const first = await ensureOdooLoaded(h, { dropDir: temp.newDir() }); // loads b.xlsx (the latest valid)
    expect(first?.source).toBe('b.xlsx');
    setMeta(h, ODOO_LOADING_KEY, JSON.stringify({ source: 'b.xlsx', date: '2026-11-30T10:00:00' })); // ...and the worker died

    const after = await ensureOdooLoaded(h, { dropDir: temp.newDir() });
    expect(after?.source).toBe('a.xlsx'); // b refused for good, a loaded instead
    expect(h.db.select({ status: odooImports.status, warnings: odooImports.warnings }).from(odooImports).all())
      .toEqual([{ status: 'valid', warnings: null }, { status: 'rejected', warnings: [CRASH_REASON] }]);
    expect(getMeta(h, ODOO_LOADING_KEY)).toBeNull();
    } finally {
      if (envBefore === undefined) delete process.env.PDP_DATA_DIR;
      else process.env.PDP_DATA_DIR = envBefore;
    }
  });

  it('refuses a dropped file that crashed the worker until it changes or a forced load is asked for', async () => {
    const h = openMemoryDb();
    const drop = temp.newDir();
    await writeExport(path.join(drop, 'export.xlsx'), [{ record_id: '1', sku: 'LP1', ...active }]);
    const loaded = await ensureOdooLoaded(h, { dropDir: drop });
    setMeta(h, 'odoo_source_date', 'older'); // pretend a newer file arrived, then the load of it crashed
    setMeta(h, ODOO_LOADING_KEY, JSON.stringify({ source: 'export.xlsx', date: loaded!.source_date }));
    await expect(ensureOdooLoaded(h, { dropDir: drop })).rejects.toBeInstanceOf(OdooLoadRefused);
    expect(getMeta(h, CRASHED_KEY)).toBe(`export.xlsx|${loaded!.source_date}`);
    await expect(ensureOdooLoaded(h, { dropDir: drop })).rejects.toThrow(/run "odoo --force"/); // still refused, no load tried
    expect((await ensureOdooLoaded(h, { dropDir: drop, force: true }))?.reloaded).toBe(true);
    expect(getMeta(h, CRASHED_KEY)).toBeNull();
    closeHandle(h);
  });
});
