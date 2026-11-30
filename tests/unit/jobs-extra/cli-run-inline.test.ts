// The CLI goes through the shared queue: with no live worker it takes the worker lock and runs the queue in-process
// (recovering a dead worker's job first); with a live worker it only waits. Commands print like Python's cli.py.
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type DbHandle } from '@/lib/db/client';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import { makeCliContext } from '@/lib/jobs/cli-runner';
import { runJobToEnd, WORKER_FRESH_MS } from '@/lib/jobs/run-inline';
import { createWorker } from '@/worker/index';
import { dataCommands } from '@/scripts/cli/commands-data';
import { scanCommands } from '@/scripts/cli/commands-scan';
import { seedWeb } from '../../helpers/builders';
import { scalar, setMeta, tmpPathFixture } from '../../helpers/memory-db';

const tmp = tmpPathFixture();
let h: DbHandle;
beforeEach(() => {
  h = tmp.connect(tmp.useAppDb());
});

const command = (name: string) => [...dataCommands, ...scanCommands].find((c) => c.name === name)!;
function cli() {
  const out: string[] = [];
  const ctx = makeCliContext(h, (m) => out.push(m), (log) => createWorker({ handle: h, log, pollMs: 5, heartbeatMs: 60_000 }));
  return { ctx, out };
}

describe('CLI over the queue', () => {
  it('no worker alive: `check` runs in-process, prints the Python report, and releases the worker lock', async () => {
    seedWeb(h);
    const { ctx, out } = cli();
    expect(await command('check').run(['-c', 'https://www.lovepop.com/collections/xmas?x=1'], ctx)).toBe(0);
    const text = out.join('\n');
    expect(text).toContain('== Price checks ==');
    expect(text).toContain('== Description checks ==');
    expect(text).toMatch(/ {2}Price {18}(FAIL|MANUAL|NO_REFERENCE|PASS)/);
    expect(scalar(h, "SELECT status FROM jobs WHERE type='check'")).toBe('done');
    expect(scalar(h, "SELECT COUNT(*) FROM meta WHERE key='worker_lock'")).toBe(0);
    expect(scalar(h, 'SELECT COUNT(*) FROM check_results')).toBe(3 * 17);
  });

  it('refuses a handle that is not a collection handle or URL, and an unscanned collection', async () => {
    const { ctx, out } = cli();
    await expect(command('check').run(['-c', 'a b/c'], ctx)).rejects.toThrow(/Not a collection URL or handle/);
    expect(await command('check').run(['-c', 'never-scanned'], ctx)).toBe(1);
    expect(out.at(-1)).toBe("CHECK FAILED: Collection 'never-scanned' has not been scanned yet. Run: scan -c never-scanned");
  });

  it('a dead worker left a job running: the inline run fails it ("worker restarted") once, then runs ours', async () => {
    h.sqlite.prepare("insert into jobs(type, status, created_at, started_at, heartbeat_at) values ('noop','running','2026-11-30T10:00:00','2026-11-30T10:00:00','2026-11-30T10:00:00')").run();
    const id = enqueueJob(h.db, { type: 'noop' });
    const done = await runJobToEnd(h, id, { makeWorker: () => createWorker({ handle: h, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }), pollMs: 5 });
    expect(done.status).toBe('done');
    expect(getJob(h.db, 1)).toMatchObject({ status: 'failed', error: 'worker restarted' });
  });

  it('a live worker (fresh lock): the CLI only waits while that worker runs the job', async () => {
    setMeta(h, 'worker_lock', JSON.stringify({ pid: process.pid, token: 'other', heartbeatAt: 'now', heartbeatMs: Date.now() }));
    const id = enqueueJob(h.db, { type: 'noop' });
    let inline = 0;
    const waiting = runJobToEnd(h, id, { makeWorker: () => { inline++; return createWorker({ handle: h }); }, pollMs: 5 });
    const other = openDatabase(path.join(process.env.PDP_DATA_DIR!, 'pdp-audit.db'));
    try {
      await new Promise((r) => setTimeout(r, 30));
      expect(getJob(h.db, id)?.status).toBe('queued');
      expect(await createWorker({ handle: other, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }).tick()).toBe(true);
      expect((await waiting).status).toBe('done');
      expect(inline).toBe(0);
    } finally {
      other.sqlite.close();
    }
  });

  it('a live worker whose heartbeat is 90 s old (a long synchronous parse) is still waited for, not taken over', async () => {
    expect(WORKER_FRESH_MS).toBeGreaterThanOrEqual(3 * 60_000);
    setMeta(h, 'worker_lock', JSON.stringify({ pid: process.pid, token: 'busy', heartbeatAt: 'then', heartbeatMs: Date.now() - 90_000 }));
    const id = enqueueJob(h.db, { type: 'noop' });
    let inline = 0;
    const waiting = runJobToEnd(h, id, { makeWorker: () => { inline++; return createWorker({ handle: h }); }, pollMs: 5 });
    await new Promise((r) => setTimeout(r, 30));
    expect(getJob(h.db, id)?.status).toBe('queued');
    expect(inline).toBe(0);
    h.sqlite.prepare("UPDATE jobs SET status = 'done' WHERE id = ?").run(id); // the busy worker finishes it
    expect((await waiting).status).toBe('done');
    expect(inline).toBe(0);
  });

  it('`status` prints the data ages and the scanned collections', async () => {
    seedWeb(h);
    setMeta(h, 'odoo_source', 'export.xlsx');
    const { ctx, out } = cli();
    expect(await command('status').run([], ctx)).toBe(0);
    expect(out).toEqual([
      'Odoo export:     export.xlsx (loaded never)',
      'Catalog index:   never products, refreshed 2026-11-12T09:00:00',
      'Collection list: refreshed never',
      'Scanned collections: 1',
      '  2026-11-12T10:00:00        xmas', // product_count NULL (never listed by a scan here): blank, not a crash
    ]);
  });
});
