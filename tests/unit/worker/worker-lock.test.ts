import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import { WorkerLockError } from '@/lib/db/worker-lock';
import { createWorker } from '@/worker/index';
import type { HandlerRegistry } from '@/worker/handler-registry';
import { useTempDb } from '../db/helpers/temp-db';

const fast = { pollMs: 5, heartbeatMs: 5 };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function deferred() {
  let release!: () => void;
  const promise = new Promise<void>((r) => (release = r));
  return { promise, release };
}

async function until(check: () => boolean, ms = 3000): Promise<void> {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error('timed out waiting for condition');
    await wait(5);
  }
}

describe('worker singleton + startup-only recovery (review W1)', () => {
  const temp = useTempDb();

  it('a second worker does not fail the live job of worker A nor run a second job', async () => {
    const file = path.join(temp.newDir(), 'two.db');
    const a = temp.open(file);
    const b = temp.open(file);
    const gate = deferred();
    const ran: number[] = [];
    const handlers: HandlerRegistry = {
      noop: async ({ job }) => {
        ran.push(job.id);
        await gate.promise; // A "blocks": its heartbeat is starved (interval 60 s)
        return { ok: true };
      },
    };
    const first = enqueueJob(a.db, { type: 'noop' });
    const second = enqueueJob(a.db, { type: 'noop' });
    const workerA = createWorker({ handle: a, handlers, pollMs: 5, heartbeatMs: 60_000 });
    const runningA = workerA.start();
    await until(() => getJob(a.db, first)?.status === 'running');

    const workerB = createWorker({ handle: b, handlers, ...fast });
    await expect(workerB.start()).rejects.toBeInstanceOf(WorkerLockError);
    expect(await workerB.tick().catch(() => 'tick-refused')).not.toBe(true); // tick must not recover or claim past A

    expect(getJob(a.db, first)?.status).toBe('running');
    expect(getJob(a.db, second)?.status).toBe('queued');
    expect(ran).toEqual([first]);

    gate.release();
    await until(() => getJob(a.db, second)?.status === 'done');
    expect(getJob(a.db, first)).toMatchObject({ status: 'done', error: null });
    workerA.stop();
    await runningA;
  });

  it('tick() never recovers a running job (even one with an old heartbeat)', async () => {
    const h = temp.open();
    h.sqlite
      .prepare("insert into jobs(type, status, created_at, started_at, heartbeat_at) values ('noop','running','2020-01-01T00:00:00','2020-01-01T00:00:00','2020-01-01T00:00:00')")
      .run();
    const queued = enqueueJob(h.db, { type: 'noop' });
    expect(await createWorker({ handle: h, ...fast }).tick()).toBe(false);
    expect(getJob(h.db, 1)?.status).toBe('running');
    expect(getJob(h.db, queued)?.status).toBe('queued');
  });

  it('start() recovers jobs left running by a dead worker once, then runs the queue', async () => {
    const h = temp.open();
    h.sqlite
      .prepare("insert into jobs(type, status, created_at, started_at, heartbeat_at) values ('noop','running','2026-11-30T10:00:00','2026-11-30T10:00:00','2026-11-30T10:00:00')")
      .run();
    const next = enqueueJob(h.db, { type: 'noop' });
    const worker = createWorker({ handle: h, ...fast });
    const running = worker.start();
    await until(() => getJob(h.db, next)?.status === 'done');
    worker.stop();
    await running;
    expect(getJob(h.db, 1)).toMatchObject({ status: 'failed', error: 'worker restarted' });
  });

  it('takes over a lock whose process is dead, and releases its own on stop', async () => {
    const h = temp.open();
    const dead = spawnSync(process.execPath, ['-e', '0']);
    expect(dead.status).toBe(0);
    const stamp = new Date().toISOString();
    h.sqlite
      .prepare("insert into meta(key, value) values ('worker_lock', ?)")
      .run(JSON.stringify({ pid: dead.pid, token: 'old', heartbeatAt: '2026-11-30T10:00:00', heartbeatMs: Date.now(), stamp }));
    const worker = createWorker({ handle: h, ...fast });
    const running = worker.start();
    await until(() => (h.sqlite.prepare("select value from meta where key='worker_lock'").get() as { value: string } | undefined)?.value.includes(String(process.pid)) === true);
    worker.stop();
    await running;
    expect(h.sqlite.prepare("select 1 from meta where key='worker_lock'").get()).toBeUndefined();
  });

  it('refuses a lock held by a live process but takes it once the heartbeat is older than the expiry', async () => {
    const h = temp.open();
    const row = (heartbeatMs: number) =>
      JSON.stringify({ pid: process.pid, token: 'other', heartbeatAt: '2026-11-30T10:00:00', heartbeatMs });
    h.sqlite.prepare("insert into meta(key, value) values ('worker_lock', ?)").run(row(Date.now()));
    await expect(createWorker({ handle: h, ...fast }).start()).rejects.toThrow(WorkerLockError);

    h.sqlite.prepare("update meta set value = ? where key = 'worker_lock'").run(row(Date.now() - 11 * 60_000));
    const worker = createWorker({ handle: h, ...fast });
    const running = worker.start();
    await wait(30);
    worker.stop();
    await running; // acquired (did not throw)
  });
});

describe('losing the job mid-run', () => {
  const temp = useTempDb();

  it('aborts the handler when the heartbeat touches 0 rows, and surfaces the discarded result', async () => {
    const h = temp.open();
    const logs: string[] = [];
    const handlers: HandlerRegistry = {
      noop: ({ signal }) =>
        new Promise((resolve) => {
          signal.addEventListener('abort', () => resolve({ late: true }), { once: true });
        }),
    };
    const id = enqueueJob(h.db, { type: 'noop' });
    const worker = createWorker({ handle: h, handlers, ...fast, log: (m) => logs.push(m) });
    const ticking = worker.tick();
    await until(() => getJob(h.db, id)?.status === 'running');
    h.sqlite.prepare("update jobs set status='failed', error='failed externally' where id=?").run(id);
    await ticking; // resolves only because the heartbeat aborted the handler
    expect(getJob(h.db, id)).toMatchObject({ status: 'failed', error: 'failed externally', result: null });
    expect(logs.join('\n')).toMatch(/job \d+ .*no longer running/);
  });

  it('progress() on a lost job throws so a handler loop stops, and heartbeat advances with progress', async () => {
    const h = temp.open();
    const id = enqueueJob(h.db, { type: 'noop' });
    let seen: string | null | undefined;
    let thrown: unknown;
    const handlers: HandlerRegistry = {
      noop: async ({ progress }) => {
        progress(1, 3, 'one');
        seen = getJob(h.db, id)?.heartbeatAt;
        h.sqlite.prepare("update jobs set status='failed' where id=?").run(id);
        try {
          progress(2, 3, 'two');
        } catch (err) {
          thrown = err;
          throw err;
        }
        return {};
      },
    };
    let tickNo = 0;
    const clock = () => new Date(Date.UTC(2026, 10, 30, 10, 0, tickNo++));
    await createWorker({ handle: h, handlers, ...fast, heartbeatMs: 60_000, clock }).tick();
    expect(seen).toMatch(/^2026-11-30T\d{2}:\d{2}:\d{2}$/);
    expect(String(thrown)).toMatch(/no longer running/);
  });
});

describe('lock row hygiene and refusal message', () => {
  const temp = useTempDb();
  const lockRow = (pid: number, heartbeatMs: number) =>
    JSON.stringify({ pid, token: 'other', heartbeatAt: '2026-11-30T10:00:00', heartbeatMs });

  it.each([0, -1, 1.5])('treats a lock with pid %s as corrupt and takes it over (process.kill(0) would look alive)', async (pid) => {
    const h = temp.open();
    h.sqlite.prepare("insert into meta(key, value) values ('worker_lock', ?)").run(lockRow(pid, Date.now()));
    const worker = createWorker({ handle: h, ...fast });
    const running = worker.start();
    await until(() => (h.sqlite.prepare("select value from meta where key='worker_lock'").get() as { value: string }).value.includes(`"pid":${process.pid}`));
    worker.stop();
    await running;
  });

  it('the refusal names the pid, the heartbeat age and how to clear a stale lock', async () => {
    const h = temp.open();
    h.sqlite.prepare("insert into meta(key, value) values ('worker_lock', ?)").run(lockRow(process.pid, Date.now() - 125_000));
    const err = await createWorker({ handle: h, ...fast }).start().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(WorkerLockError);
    const message = (err as Error).message;
    expect(message).toContain(`pid ${process.pid}`);
    expect(message).toMatch(/last heartbeat 2 min 5 s ago/);
    expect(message).toMatch(/10 min/);
    expect(message).toContain("DELETE FROM meta WHERE key = 'worker_lock'");
  });
});
