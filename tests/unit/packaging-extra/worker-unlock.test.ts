// `npm run worker:unlock` (phase 10 R6): clears a lock left by a crash or a reboot without a sqlite3 client, and
// refuses (unless --force) when the holder still beats like a live worker. The web app may stay open.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { clearWorkerLock, LOCK_FRESH_MS, WorkerLockError } from '@/lib/db/worker-lock';
import { useTempDb } from '../db/helpers/temp-db';

const lockRow = (pid: number, heartbeatMs: number) =>
  JSON.stringify({ pid, token: 't', heartbeatAt: '2026-12-01T10:00:00', heartbeatMs });
const NOW = new Date('2026-12-01T10:00:00Z');
const DEAD_PID = 2_147_483_000; // no such process

describe('clearWorkerLock', () => {
  const temp = useTempDb();
  const lockOf = (h: ReturnType<typeof temp.open>) => h.sqlite.prepare("select value from meta where key = 'worker_lock'").get();
  const setLock = (h: ReturnType<typeof temp.open>, value: string) =>
    h.sqlite.prepare("insert into meta(key, value) values ('worker_lock', ?)").run(value);

  it('no lock: nothing to do', () => {
    expect(clearWorkerLock(temp.open().sqlite, { now: NOW })).toEqual({ status: 'none' });
  });

  it('a dead pid is cleared', () => {
    const h = temp.open();
    setLock(h, lockRow(DEAD_PID, NOW.getTime() - 1000));
    expect(clearWorkerLock(h.sqlite, { now: NOW })).toEqual({ status: 'cleared', pid: DEAD_PID, heartbeatAgeMs: 1000 });
    expect(lockOf(h)).toBeUndefined();
  });

  it('a live pid without a recent heartbeat (recycled pid after a reboot) is cleared', () => {
    const h = temp.open();
    setLock(h, lockRow(process.pid, NOW.getTime() - LOCK_FRESH_MS - 1));
    expect(clearWorkerLock(h.sqlite, { now: NOW })).toMatchObject({ status: 'cleared', pid: process.pid });
    expect(lockOf(h)).toBeUndefined();
  });

  it('a live pid with a fresh heartbeat is refused and kept; --force clears it', () => {
    const h = temp.open();
    setLock(h, lockRow(process.pid, NOW.getTime() - 5000));
    expect(clearWorkerLock(h.sqlite, { now: NOW })).toEqual({ status: 'refused', pid: process.pid, heartbeatAgeMs: 5000 });
    expect(lockOf(h)).toBeDefined();
    expect(clearWorkerLock(h.sqlite, { now: NOW, force: true })).toMatchObject({ status: 'cleared', pid: process.pid });
    expect(lockOf(h)).toBeUndefined();
  });

  it('a corrupt lock row is cleared', () => {
    const h = temp.open();
    setLock(h, '{not json');
    expect(clearWorkerLock(h.sqlite, { now: NOW })).toEqual({ status: 'cleared', pid: null, heartbeatAgeMs: null });
  });

  it('the worker refusal points to npm run worker:unlock, not to a sqlite3 client', () => {
    const message = new WorkerLockError(123, 125_000).message;
    expect(message).toContain('npm run worker:unlock');
    expect(message).not.toMatch(/DELETE FROM|stop the web app/);
  });
});

describe('scripts/worker-unlock.ts (real process)', () => {
  const temp = useTempDb();
  const run = (dir: string, ...args: string[]) =>
    spawnSync(process.execPath, ['--import', 'tsx', path.join(process.cwd(), 'scripts', 'worker-unlock.ts'), ...args], {
      env: { ...process.env, PDP_DATA_DIR: dir },
      encoding: 'utf8',
    });

  it('clears a stale lock (exit 0) and refuses a live one (exit 1)', () => {
    const dir = temp.newDir();
    const seed = openDatabase(path.join(dir, 'pdp-audit.db'));
    seed.sqlite.prepare("insert into meta(key, value) values ('worker_lock', ?)").run(lockRow(DEAD_PID, Date.now()));
    closeHandle(seed);
    const cleared = run(dir);
    expect([cleared.status, cleared.stdout]).toEqual([0, expect.stringMatching(/Removed the worker lock.*pid 2147483000/)]);
    expect(run(dir).stdout).toMatch(/No worker lock/);

    const live = openDatabase(path.join(dir, 'pdp-audit.db'));
    live.sqlite.prepare("insert into meta(key, value) values ('worker_lock', ?)").run(lockRow(process.pid, Date.now()));
    closeHandle(live);
    const refused = run(dir);
    expect([refused.status, refused.stderr]).toEqual([1, expect.stringMatching(/looks alive.*--force/s)]);
    expect(run(dir, '--force').status).toBe(0);
  }, 60_000);
});
