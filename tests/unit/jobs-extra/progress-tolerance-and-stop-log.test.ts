// Follow-ups of group A: progress() survives a transient SQLITE_BUSY like the heartbeat does (R1), and the log line of
// a job stopped by the worker says so instead of "no longer running". Plus the message → progress-bar parser.
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as jobsRepo from '@/lib/db/jobs-repo';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import { JobStopped, jobNotifier, MAX_PROGRESS_FAILURES, tolerantProgress } from '@/lib/jobs/progress';
import type { HandlerRegistry } from '@/worker/handler-registry';
import { createWorker } from '@/worker/index';
import { useTempDb } from '../db/helpers/temp-db';

vi.mock('@/lib/db/jobs-repo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/db/jobs-repo')>();
  return { ...actual, setProgress: vi.fn(actual.setProgress) };
});
const setProgress = vi.mocked(jobsRepo.setProgress);
const realSetProgress = setProgress.getMockImplementation()!;
const busy = () => Object.assign(new Error('database is locked'), { code: 'SQLITE_BUSY' });

describe('tolerantProgress', () => {
  const lost = () => { throw new Error('lost'); };
  const failed = (e: Error) => { throw e; };

  it('skips a transient write error, resets on success, fails on the third in a row', () => {
    const logs: string[] = [];
    const outcomes = ['throw', 'ok', 'throw', 'throw', 'throw'];
    const report = tolerantProgress({
      write: () => { if (outcomes.shift() === 'throw') throw busy(); return true; },
      lost, failed, log: (m) => logs.push(m), label: 'job 7',
    });
    report({ current: 1 });
    report({ current: 2 });
    report({ current: 3 });
    report({ current: 4 });
    expect(() => report({ current: 5 })).toThrow(`progress update failed ${MAX_PROGRESS_FAILURES} consecutive times (last: database is locked)`);
    expect(logs).toEqual([
      'progress update failed for job 7 (1/3): database is locked; skipped',
      'progress update failed for job 7 (1/3): database is locked; skipped',
      'progress update failed for job 7 (2/3): database is locked; skipped',
    ]);
  });

  it('a write that touches no row means the job was lost', () => {
    const report = tolerantProgress({ write: () => false, lost, failed, log: () => undefined, label: 'job 1' });
    expect(() => report({ current: 1 })).toThrow('lost');
  });
});

describe('worker progress and stop log', () => {
  const temp = useTempDb();
  afterEach(() => setProgress.mockImplementation(realSetProgress));

  it('a single SQLITE_BUSY on progress does not fail the job', async () => {
    const h = temp.open();
    const id = enqueueJob(h.db, { type: 'noop' });
    setProgress.mockImplementationOnce(() => { throw busy(); });
    const logs: string[] = [];
    const handlers: HandlerRegistry = {
      noop: async ({ progress }) => {
        for (let i = 1; i <= 3; i++) progress(i, 3, `step ${i}`);
        return { ok: true };
      },
    };
    await createWorker({ handle: h, handlers, pollMs: 5, heartbeatMs: 60_000, log: (m) => logs.push(m) }).tick();
    expect(getJob(h.db, id)).toMatchObject({ status: 'done', error: null, progressCurrent: 3, progressMessage: 'step 3' });
    expect(logs.filter((l) => /progress update failed/.test(l))).toHaveLength(1);
  });

  it('three failing progress writes in a row fail the job with the reason', async () => {
    const h = temp.open();
    const id = enqueueJob(h.db, { type: 'noop' });
    setProgress.mockImplementation(() => { throw busy(); });
    const handlers: HandlerRegistry = { noop: async ({ progress }) => { for (let i = 1; i <= 5; i++) progress(i); return {}; } };
    await createWorker({ handle: h, handlers, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }).tick();
    setProgress.mockImplementation(realSetProgress);
    expect(getJob(h.db, id)?.error).toBe('progress update failed 3 consecutive times (last: database is locked)');
  });

  it('a job stopped by the worker is logged as stopped, not as "no longer running"', async () => {
    const h = temp.open();
    const id = enqueueJob(h.db, { type: 'noop', payload: { sleepMs: 10_000 } });
    const logs: string[] = [];
    const worker = createWorker({ handle: h, pollMs: 5, heartbeatMs: 60_000, log: (m) => logs.push(m) });
    const ticking = worker.tick();
    await new Promise((r) => setTimeout(r, 50));
    worker.stop();
    await ticking;
    expect(getJob(h.db, id)).toMatchObject({ status: 'failed', error: 'stopped' });
    expect(logs.join('\n')).toMatch(new RegExp(`job ${id} stopped`));
    expect(logs.join('\n')).not.toMatch(/no longer running/);
  });
});

describe('jobNotifier', () => {
  it('reads the step from the Python message shapes only, and stops once the job signal fired', () => {
    const calls: [number, number | null | undefined, string | null | undefined][] = [];
    const ctl = new AbortController();
    const notify = jobNotifier({ signal: ctl.signal, progress: (c, t, m) => calls.push([c, t, m]) });
    notify('Reading the live collection grid of x (Constructor) …');
    notify('  [3/40] some-handle');
    notify('lovepop.com answered HTTP 429 (too many requests) on /x: slowing down, waiting 15s before retry 1/4');
    notify('Collection list 2/5: xmas');
    notify('Flash Sale badge 1/2: gap');
    notify('  page 4: 1000 products');
    expect(calls.map(([c, t]) => [c, t])).toEqual([[0, null], [3, 40], [3, 40], [2, 5], [1, 2], [4, null]]);
    expect(calls[1]![2]).toBe('[3/40] some-handle');
    ctl.abort();
    expect(() => notify('more')).toThrow(JobStopped);
  });
});
