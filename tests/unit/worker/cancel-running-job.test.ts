// A running job cancelled from outside (cancelJobRow, what POST /api/jobs/:id/cancel does) through the real worker:
// the handler is stopped at its next progress report, the row stays failed "cancelled" (the worker's own completeJob /
// failJob write 0 rows), and the next waiting job is taken afterwards. A handler that ends without reporting again
// cannot turn the cancelled job into done.
import { describe, expect, it } from 'vitest';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import { CANCELLABLE_RUNNING_TYPES } from '@/lib/jobs/cancellable';
import { cancelJobRow } from '@/lib/jobs/cancel-job';
import { createWorker } from '@/worker/index';
import type { Handler } from '@/worker/handler-registry';
import { useTempDb } from '../db/helpers/temp-db';
import type { DbHandle } from '@/lib/db/client';

const SCAN = { handle: 'x' };

function worker(h: DbHandle, handlers: Parameters<typeof createWorker>[0]['handlers'], logs: string[] = []) {
  return createWorker({ handle: h, handlers, pollMs: 5, heartbeatMs: 60_000, log: (m) => logs.push(m) });
}

describe('cancelling a running job', () => {
  const temp = useTempDb();

  it('stops the handler at the next progress report, keeps failed/cancelled, then runs the next job', async () => {
    const h = temp.open();
    const first = enqueueJob(h.db, { type: 'scan', payload: SCAN });
    const second = enqueueJob(h.db, { type: 'holidays', payload: {} });
    const reports: number[] = [];
    let afterCancel: unknown = 'handler did not run on';
    let snapshot: ReturnType<typeof getJob>;
    const scan: Handler = async ({ progress }) => {
      progress(1, 3, 'one');
      reports.push(1);
      const res = cancelJobRow(h.db, first, CANCELLABLE_RUNNING_TYPES);
      expect(res.ok).toBe(true);
      snapshot = getJob(h.db, first);
      try {
        progress(2, 3, 'two'); // the next report notices the cancel and throws
        reports.push(2);
      } catch (err) {
        afterCancel = err;
        throw err;
      }
      return { never: 'reached' };
    };
    const logs: string[] = [];
    const w = worker(h, { scan, holidays: async () => ({ ok: true }) }, logs);

    expect(await w.tick()).toBe(true);
    expect(reports).toEqual([1]);
    expect(afterCancel).toBeInstanceOf(Error);
    const job = getJob(h.db, first)!;
    expect(job).toMatchObject({ status: 'failed', error: 'cancelled', result: null, progressCurrent: 1, progressTotal: 3, finishedAt: snapshot!.finishedAt });
    expect(logs.join('\n')).toMatch(/failed or stopped outside this worker/);

    expect(getJob(h.db, second)).toMatchObject({ status: 'queued' }); // the first one is not running any more: nothing was running over it
    expect(await w.tick()).toBe(true);
    expect(getJob(h.db, second)).toMatchObject({ status: 'done', result: { ok: true } });
    expect(getJob(h.db, first)).toMatchObject({ status: 'failed', error: 'cancelled' });
  });

  it('the handler aborts: its signal fires too (the heartbeat or the report saw the job lost)', async () => {
    const h = temp.open();
    const id = enqueueJob(h.db, { type: 'catalog', payload: { collectionsOnly: false } });
    let aborted = false;
    const catalog: Handler = async ({ progress, signal }) => {
      progress(1, null, 'start');
      cancelJobRow(h.db, id, CANCELLABLE_RUNNING_TYPES);
      try {
        progress(2, null, 'next');
      } finally {
        aborted = signal.aborted;
      }
      return {};
    };
    await worker(h, { catalog }).tick();
    expect(aborted).toBe(true);
    expect(getJob(h.db, id)).toMatchObject({ status: 'failed', error: 'cancelled' });
  });

  it('a handler that finishes with a result after the cancel does not turn it into done', async () => {
    const h = temp.open();
    const id = enqueueJob(h.db, { type: 'check', payload: SCAN });
    const logs: string[] = [];
    const check: Handler = async ({ progress }) => {
      progress(1, 2, 'running');
      cancelJobRow(h.db, id, CANCELLABLE_RUNNING_TYPES); // no further report: the handler just returns
      return { message: 'late result' };
    };
    await worker(h, { check }, logs).tick();
    expect(getJob(h.db, id)).toMatchObject({ status: 'failed', error: 'cancelled', result: null });
    expect(logs.join('\n')).toMatch(/result discarded: job is no longer running/);
  });

  it('a waiting job that is cancelled is never claimed', async () => {
    const h = temp.open();
    const id = enqueueJob(h.db, { type: 'scan', payload: SCAN });
    let ran = false;
    expect(cancelJobRow(h.db, id, CANCELLABLE_RUNNING_TYPES).ok).toBe(true);
    expect(await worker(h, { scan: async () => { ran = true; return {}; } }).tick()).toBe(false);
    expect(ran).toBe(false);
    expect(getJob(h.db, id)).toMatchObject({ status: 'failed', error: 'cancelled' });
  });
});
