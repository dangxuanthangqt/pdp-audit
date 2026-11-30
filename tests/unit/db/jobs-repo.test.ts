import { describe, expect, it } from 'vitest';
import { claimNextJob } from '@/worker/claim';
import { completeJob, enqueueJob, failJob, failStaleJobs, getJob, setProgress, touchHeartbeat } from '@/lib/db/jobs-repo';
import { useTempDb } from './helpers/temp-db';

const T0 = '2026-11-30T10:00:00.000Z';
const T1 = '2026-11-30T10:00:10.000Z';
const T2 = '2026-11-30T10:05:00.000Z';

describe('jobs repository', () => {
  const temp = useTempDb();

  it('enqueues a queued job with JSON payload and zero progress', () => {
    const { db } = temp.open();
    const id = enqueueJob(db, { type: 'noop', payload: { a: [1, 2] }, createdBy: 'vi' }, T0);
    expect(getJob(db, id)).toMatchObject({
      type: 'noop', status: 'queued', payload: { a: [1, 2] }, createdBy: 'vi', createdAt: T0, progressCurrent: 0,
    });
  });

  it('heartbeat moves heartbeat_at only for a running job', () => {
    const h = temp.open();
    const id = enqueueJob(h.db, { type: 'noop' }, T0);
    touchHeartbeat(h.db, id, T1); // still queued: ignored
    expect(getJob(h.db, id)?.heartbeatAt).toBeNull();
    claimNextJob(h.sqlite, T0);
    touchHeartbeat(h.db, id, T1);
    expect(getJob(h.db, id)?.heartbeatAt).toBe(T1);
  });

  it('records progress and completes with a result', () => {
    const h = temp.open();
    const id = enqueueJob(h.db, { type: 'noop' }, T0);
    claimNextJob(h.sqlite, T0);
    setProgress(h.db, id, { current: 3, total: 10, message: 'working' });
    expect(getJob(h.db, id)).toMatchObject({ progressCurrent: 3, progressTotal: 10, progressMessage: 'working' });
    expect(completeJob(h.db, id, { ok: true }, T1)).toBe(true);
    expect(getJob(h.db, id)).toMatchObject({ status: 'done', finishedAt: T1, result: { ok: true }, error: null });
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

  describe('failStaleJobs', () => {
    it('fails running jobs whose heartbeat is older than the cutoff', () => {
      const h = temp.open();
      const id = enqueueJob(h.db, { type: 'noop' }, T0);
      claimNextJob(h.sqlite, T0);
      expect(failStaleJobs(h.db, 60_000, T2)).toBe(1);
      expect(getJob(h.db, id)).toMatchObject({ status: 'failed', error: 'worker restarted', finishedAt: T2 });
    });

    it('keeps a running job with a fresh heartbeat', () => {
      const h = temp.open();
      const id = enqueueJob(h.db, { type: 'noop' }, T0);
      claimNextJob(h.sqlite, T0);
      touchHeartbeat(h.db, id, T2);
      expect(failStaleJobs(h.db, 60_000, T2)).toBe(0);
      expect(getJob(h.db, id)?.status).toBe('running');
    });

    it('uses started_at when a running job never wrote a heartbeat', () => {
      const h = temp.open();
      h.sqlite.prepare("insert into jobs(type, status, created_at, started_at) values ('noop','running',?,?)").run(T0, T0);
      expect(failStaleJobs(h.db, 60_000, T2)).toBe(1);
    });

    it('does not touch queued, done or failed jobs', () => {
      const h = temp.open();
      h.sqlite.prepare("insert into jobs(type, status, created_at) values ('noop','queued',?),('noop','done',?),('noop','failed',?)").run(T0, T0, T0);
      expect(failStaleJobs(h.db, 60_000, T2)).toBe(0);
    });

    it('unblocks the queue: a stale running job no longer blocks claiming', () => {
      const h = temp.open();
      enqueueJob(h.db, { type: 'noop' }, T0);
      const second = enqueueJob(h.db, { type: 'noop' }, T0);
      claimNextJob(h.sqlite, T0);
      expect(claimNextJob(h.sqlite, T2)).toBeNull();
      failStaleJobs(h.db, 60_000, T2);
      expect(claimNextJob(h.sqlite, T2)).toBe(second);
    });
  });
});
