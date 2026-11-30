import { afterEach, describe, expect, it, vi } from 'vitest';
import * as jobsRepo from '@/lib/db/jobs-repo';
import { enqueueJob, failJob, getJob } from '@/lib/db/jobs-repo';
import type { HandlerRegistry } from '@/worker/handler-registry';
import { createWorker } from '@/worker/index';
import { useTempDb } from '../db/helpers/temp-db';

vi.mock('@/lib/db/jobs-repo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/db/jobs-repo')>();
  return { ...actual, touchHeartbeat: vi.fn(actual.touchHeartbeat) };
});

const touch = vi.mocked(jobsRepo.touchHeartbeat);
const realTouch = touch.getMockImplementation()!;
const busy = () => Object.assign(new Error('database is locked'), { code: 'SQLITE_BUSY' });

/** Handler that runs for `ms` and reports whether its signal fired. */
function watcher(ms: number, seen: { aborted: boolean }): HandlerRegistry {
  return {
    noop: async ({ signal }) => {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, ms);
        signal.addEventListener('abort', () => (clearTimeout(timer), resolve()), { once: true });
      });
      seen.aborted = signal.aborted;
      if (signal.aborted) throw new Error('aborted by heartbeat');
      return { ok: true };
    },
  };
}

describe('heartbeat failure handling', () => {
  const temp = useTempDb();
  afterEach(() => touch.mockImplementation(realTouch));

  const setup = () => {
    const handle = temp.open();
    const logs: string[] = [];
    const id = enqueueJob(handle.db, { type: 'noop' });
    const seen = { aborted: false };
    const worker = (ms: number) => createWorker({ handle, handlers: watcher(ms, seen), pollMs: 5, heartbeatMs: 5, log: (m) => logs.push(m) });
    return { handle, logs, id, seen, worker };
  };

  it('aborts the handler when the heartbeat touches 0 rows (job lost)', async () => {
    const { handle, logs, id, seen, worker } = setup();
    const ticking = worker(2000).tick();
    await new Promise((r) => setTimeout(r, 40));
    expect(failJob(handle.db, id, 'failed externally')).toBe(true);
    await ticking;
    expect(seen.aborted).toBe(true);
    expect(getJob(handle.db, id)).toMatchObject({ status: 'failed', error: 'failed externally' });
    expect(logs.some((l) => /no longer running/.test(l))).toBe(true);
  });

  it('logs and retries a single transient heartbeat error without aborting the job', async () => {
    const { handle, logs, id, seen, worker } = setup();
    touch.mockImplementationOnce(() => {
      throw busy();
    });
    await worker(120).tick();
    expect(seen.aborted).toBe(false);
    expect(getJob(handle.db, id)).toMatchObject({ status: 'done', error: null });
    expect(logs.filter((l) => /heartbeat failed/.test(l))).toHaveLength(1);
    expect(touch.mock.calls.length).toBeGreaterThan(1); // it kept beating afterwards
  });

  it('a success resets the failure streak: two errors, ok, two errors never aborts', async () => {
    const { handle, id, seen, worker } = setup();
    const outcomes = ['throw', 'throw', 'ok', 'throw', 'throw'];
    touch.mockImplementation((...args) => {
      if (outcomes.shift() === 'throw') throw busy();
      return realTouch(...args);
    });
    await worker(150).tick();
    expect(seen.aborted).toBe(false);
    expect(getJob(handle.db, id)?.status).toBe('done');
  });

  it('aborts after 3 consecutive heartbeat errors', async () => {
    const { handle, logs, id, seen, worker } = setup();
    touch.mockImplementation(() => {
      throw busy();
    });
    await worker(2000).tick();
    expect(seen.aborted).toBe(true);
    expect(touch.mock.calls.length).toBe(3); // aborted on the 3rd, no more beats afterwards
    expect(getJob(handle.db, id)).toMatchObject({ status: 'failed', error: 'aborted by heartbeat' });
    expect(logs.some((l) => /consecutive times/.test(l))).toBe(true);
  });
});
