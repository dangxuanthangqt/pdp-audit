import { describe, expect, it } from 'vitest';
import { claimNextJob } from '@/worker/claim';
import { completeJob, enqueueJob, failJob, failRunningJobs, getJob, setProgress, touchHeartbeat } from '@/lib/db/jobs-repo';
import { useTempDb } from './helpers/temp-db';

// Python format: local naive seconds (see lib/db/time.ts).
const T0 = '2026-11-30T10:00:00';
const T1 = '2026-11-30T10:00:10';
const T2 = '2026-11-30T10:05:00';

describe('jobs repository', () => {
  const temp = useTempDb();

  it('enqueues a queued job with JSON payload and zero progress', () => {
    const { db } = temp.open();
    const id = enqueueJob(db, { type: 'noop', payload: { a: [1, 2] }, createdBy: 'vi' }, T0);
    expect(getJob(db, id)).toMatchObject({
      type: 'noop', status: 'queued', payload: { a: [1, 2] }, createdBy: 'vi', createdAt: T0, progressCurrent: 0,
    });
  });

  it('default timestamps use the Python format', () => {
    const { db } = temp.open();
    const id = enqueueJob(db, { type: 'noop' });
    expect(getJob(db, id)?.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
  });

  it('heartbeat moves heartbeat_at only for a running job and reports whether it did', () => {
    const h = temp.open();
    const id = enqueueJob(h.db, { type: 'noop' }, T0);
    expect(touchHeartbeat(h.db, id, T1)).toBe(false); // still queued: ignored
    expect(getJob(h.db, id)?.heartbeatAt).toBeNull();
    claimNextJob(h.sqlite, T0);
    expect(touchHeartbeat(h.db, id, T1)).toBe(true);
    expect(getJob(h.db, id)?.heartbeatAt).toBe(T1);
  });

  it('records progress, counts it as a heartbeat, and completes with a result', () => {
    const h = temp.open();
    const id = enqueueJob(h.db, { type: 'noop' }, T0);
    claimNextJob(h.sqlite, T0);
    expect(setProgress(h.db, id, { current: 3, total: 10, message: 'working' }, T1)).toBe(true);
    expect(getJob(h.db, id)).toMatchObject({ progressCurrent: 3, progressTotal: 10, progressMessage: 'working', heartbeatAt: T1 });
    expect(completeJob(h.db, id, { ok: true }, T2)).toBe(true);
    expect(getJob(h.db, id)).toMatchObject({ status: 'done', finishedAt: T2, result: { ok: true }, error: null });
  });

  it('progress and heartbeat report false once the job left running', () => {
    const h = temp.open();
    const id = enqueueJob(h.db, { type: 'noop' }, T0);
    claimNextJob(h.sqlite, T0);
    failJob(h.db, id, 'failed externally', T1);
    expect(setProgress(h.db, id, { current: 1 }, T2)).toBe(false);
    expect(touchHeartbeat(h.db, id, T2)).toBe(false);
    expect(getJob(h.db, id)).toMatchObject({ progressCurrent: 0, heartbeatAt: T0 });
  });

  it('never overwrites a job that already left running', () => {
    const h = temp.open();
    const id = enqueueJob(h.db, { type: 'noop' }, T0);
    claimNextJob(h.sqlite, T0);
    expect(failJob(h.db, id, 'stopped', T1)).toBe(true);
    expect(completeJob(h.db, id, { late: true }, T2)).toBe(false);
    expect(failJob(h.db, id, 'again', T2)).toBe(false);
    expect(getJob(h.db, id)).toMatchObject({ status: 'failed', error: 'stopped', finishedAt: T1, result: null });
  });

  describe('failRunningJobs (worker startup recovery)', () => {
    it('fails every running job regardless of heartbeat age', () => {
      const h = temp.open();
      const id = enqueueJob(h.db, { type: 'noop' }, T0);
      claimNextJob(h.sqlite, T0);
      touchHeartbeat(h.db, id, T2); // fresh heartbeat: its owner is still dead at startup
      expect(failRunningJobs(h.db, T2)).toBe(1);
      expect(getJob(h.db, id)).toMatchObject({ status: 'failed', error: 'worker restarted', finishedAt: T2 });
    });

    it('does not touch queued, done or failed jobs', () => {
      const h = temp.open();
      h.sqlite.prepare("insert into jobs(type, status, created_at) values ('noop','queued',?),('noop','done',?),('noop','failed',?)").run(T0, T0, T0);
      expect(failRunningJobs(h.db, T2)).toBe(0);
    });

    it('unblocks the queue: a recovered job no longer blocks claiming', () => {
      const h = temp.open();
      enqueueJob(h.db, { type: 'noop' }, T0);
      const second = enqueueJob(h.db, { type: 'noop' }, T0);
      claimNextJob(h.sqlite, T0);
      expect(claimNextJob(h.sqlite, T2)).toBeNull();
      failRunningJobs(h.db, T2);
      expect(claimNextJob(h.sqlite, T2)).toBe(second);
    });
  });
});
