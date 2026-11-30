import { describe, expect, it } from 'vitest';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import { createWorker } from '@/worker/index';
import type { HandlerRegistry } from '@/worker/handler-registry';
import { useTempDb } from './helpers/temp-db';

const fast = { pollMs: 5, heartbeatMs: 5, staleMs: 60_000 };

describe('worker', () => {
  const temp = useTempDb();

  it('claims a noop job end to end: queued -> running -> done, with heartbeat', async () => {
    const handle = temp.open();
    const id = enqueueJob(handle.db, { type: 'noop', payload: { sleepMs: 40 } });
    const worker = createWorker({ handle, ...fast });
    expect(await worker.tick()).toBe(true);
    const job = getJob(handle.db, id);
    expect(job).toMatchObject({ status: 'done', error: null, progressCurrent: 1, progressTotal: 1 });
    expect(job?.startedAt).toBeTruthy();
    expect(job?.finishedAt).toBeTruthy();
    expect(job?.heartbeatAt && job.heartbeatAt > job.startedAt!).toBe(true);
    expect(await worker.tick()).toBe(false); // nothing left
  });

  it('fails the job with the handler error message', async () => {
    const handle = temp.open();
    const id = enqueueJob(handle.db, { type: 'noop' });
    const handlers: HandlerRegistry = {
      noop: async () => {
        throw new Error('boom');
      },
    };
    await createWorker({ handle, handlers, ...fast }).tick();
    expect(getJob(handle.db, id)).toMatchObject({ status: 'failed', error: 'boom' });
  });

  it('fails a job whose type has no registered handler', async () => {
    const handle = temp.open();
    const id = enqueueJob(handle.db, { type: 'does-not-exist' });
    await createWorker({ handle, ...fast }).tick();
    expect(getJob(handle.db, id)).toMatchObject({ status: 'failed' });
    expect(getJob(handle.db, id)?.error).toMatch(/does-not-exist/);
  });

  it('recovers a stale running job on startup, then runs the next one', async () => {
    const handle = temp.open();
    handle.sqlite
      .prepare("insert into jobs(type, status, created_at, started_at, heartbeat_at) values ('noop','running','2020-01-01T00:00:00.000Z','2020-01-01T00:00:00.000Z','2020-01-01T00:00:00.000Z')")
      .run();
    const next = enqueueJob(handle.db, { type: 'noop' });
    await createWorker({ handle, ...fast }).tick();
    expect(getJob(handle.db, 1)).toMatchObject({ status: 'failed', error: 'worker restarted' });
    expect(getJob(handle.db, next)?.status).toBe('done');
  });

  it('stop() marks the running job failed with "stopped" and aborts the handler', async () => {
    const handle = temp.open();
    const id = enqueueJob(handle.db, { type: 'noop', payload: { sleepMs: 10_000 } });
    const worker = createWorker({ handle, ...fast });
    const ticking = worker.tick();
    await new Promise((r) => setTimeout(r, 50));
    expect(getJob(handle.db, id)?.status).toBe('running');
    worker.stop();
    await ticking;
    expect(getJob(handle.db, id)).toMatchObject({ status: 'failed', error: 'stopped' });
  });
});
