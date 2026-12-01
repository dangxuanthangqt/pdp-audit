// Pure worker module (no top-level side effects). The process entry is worker/main.ts.
import type { DbHandle } from '@/lib/db/client';
import { completeJob, failJob, failRunningJobs, getJob, setProgress, touchHeartbeat } from '@/lib/db/jobs-repo';
import { nowIso } from '@/lib/db/time';
import {
  acquireWorkerLock,
  LOCK_EXPIRY_MS,
  releaseWorkerLock,
  touchWorkerLock,
  WorkerLockError,
} from '@/lib/db/worker-lock';
import { JobStopped, tolerantProgress } from '@/lib/jobs/progress';
import { claimNextJob } from './claim';
import { handlers as defaultHandlers, isJobType, type HandlerRegistry } from './handler-registry';

export { WorkerLockError };

export interface WorkerOptions {
  handle: DbHandle;
  handlers?: HandlerRegistry;
  /** Queue poll interval (default 2 s). */
  pollMs?: number;
  /** Heartbeat interval for the running job and for the singleton lock (default 10 s). */
  heartbeatMs?: number;
  /** A lock whose heartbeat is older than this is taken over even if its pid looks alive (default 10 min). */
  lockExpiryMs?: number;
  /** Time source, injectable for tests. */
  clock?: () => Date;
  /** Runs once in start(), after the lock is taken and before the first job (worker/main.ts: the rules import). */
  onLocked?: () => void;
  log?: (message: string) => void;
}

export interface Worker {
  /** Claim and run at most one job. Resolves true when a job ran. Does not take the lock or recover anything. */
  tick(): Promise<boolean>;
  /**
   * Take the singleton lock (throws WorkerLockError when another worker is alive), fail the jobs a
   * dead worker left `running`, run `onLocked`, then poll until stop(). Releases the lock when it ends.
   */
  start(): Promise<void>;
  /** Abort the running job (marked failed "stopped") and end the poll loop. Never throws. */
  stop(): void;
}

const MAX_HEARTBEAT_FAILURES = 3;

const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err));

class JobLostError extends Error {
  constructor(id: number) {
    super(`job ${id} is no longer running (failed or stopped externally)`);
    this.name = 'JobLostError';
  }
}

export function createWorker(opts: WorkerOptions): Worker {
  const { handle, handlers = defaultHandlers, pollMs = 2000, heartbeatMs = 10_000, lockExpiryMs = LOCK_EXPIRY_MS } = opts;
  const clock = opts.clock ?? (() => new Date());
  const now = () => nowIso(clock());
  const log = opts.log ?? ((msg: string) => console.log(`[worker ${now()}] ${msg}`));
  const { db, sqlite } = handle;
  const controller = new AbortController();
  let runningId: number | null = null;

  async function runJob(id: number): Promise<void> {
    // The job controller aborts when the worker stops OR when the job is lost (0 rows touched).
    const job$ = new AbortController();
    const abortWithWorker = () => job$.abort();
    controller.signal.addEventListener('abort', abortWithWorker, { once: true });
    runningId = id;
    // Abort only on proof the job is lost (0 rows touched) or after MAX_HEARTBEAT_FAILURES errors in a
    // row: one SQLITE_BUSY (web process holding a long write, WAL checkpoint) must not kill a healthy job.
    let failures = 0;
    const heartbeat = setInterval(() => {
      if (job$.signal.aborted) return; // already stopping (worker stop or job lost): no misleading "no longer running"
      let reason: string;
      try {
        if (touchHeartbeat(db, id, now())) {
          failures = 0;
          return;
        }
        reason = 'is no longer running (failed or stopped externally)';
      } catch (err) {
        failures++;
        if (failures < MAX_HEARTBEAT_FAILURES) {
          log(`heartbeat failed for job ${id} (${failures}/${MAX_HEARTBEAT_FAILURES}): ${messageOf(err)}; will retry`);
          return;
        }
        reason = `heartbeat failed ${failures} consecutive times (last: ${messageOf(err)})`;
      }
      log(`job ${id} ${reason}: aborting its handler`);
      clearInterval(heartbeat);
      job$.abort();
    }, heartbeatMs);
    let type = '?';
    try {
      const job = getJob(db, id);
      if (!job) throw new Error(`job ${id} disappeared after claim`);
      type = job.type;
      const handler = isJobType(job.type) ? handlers[job.type] : undefined;
      if (!handler) throw new Error(`No handler registered for job type "${job.type}"`);
      // A transient write error (SQLITE_BUSY) skips one update like a heartbeat; 0 rows touched = the job was lost.
      const progress = tolerantProgress({
        write: (p) => setProgress(db, id, p, now()),
        lost: () => { job$.abort(); throw controller.signal.aborted ? new JobStopped() : new JobLostError(id); },
        failed: (err) => { job$.abort(); throw err; },
        log, label: `job ${id}`,
      });
      const result = await handler({ job, handle, signal: job$.signal, progress: (current, total, message) => progress({ current, total, message }) });
      if (completeJob(db, id, result, now())) log(`job ${id} (${type}) done`);
      else log(`job ${id} (${type}) result discarded: ${controller.signal.aborted ? 'the job was stopped' : 'job is no longer running (failed or stopped externally)'}`);
    } catch (err) {
      if (failJob(db, id, messageOf(err), now())) log(`job ${id} (${type}) failed: ${messageOf(err)}`);
      else if (controller.signal.aborted) log(`job ${id} (${type}) stopped by the worker; its handler ended with "${messageOf(err)}"`);
      else log(`job ${id} (${type}) was failed or stopped outside this worker; its handler ended with "${messageOf(err)}"`);
    } finally {
      clearInterval(heartbeat);
      controller.signal.removeEventListener('abort', abortWithWorker);
      runningId = null;
    }
  }

  async function tick(): Promise<boolean> {
    const id = claimNextJob(sqlite, now());
    if (id === null) return false;
    await runJob(id);
    return true;
  }

  function idle(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const { signal } = controller;
      if (signal.aborted) return resolve();
      const done = () => {
        clearTimeout(timer);
        signal.removeEventListener('abort', done);
        resolve();
      };
      const timer = setTimeout(done, ms);
      signal.addEventListener('abort', done, { once: true });
    });
  }

  async function start(): Promise<void> {
    const token = acquireWorkerLock(sqlite, clock(), lockExpiryMs);
    const lockBeat = setInterval(() => {
      try {
        if (touchWorkerLock(sqlite, token, clock())) return;
        log('worker lock was taken over by another process: stopping');
      } catch (err) {
        log(`lock heartbeat failed: ${messageOf(err)}`);
        return;
      }
      stop();
    }, heartbeatMs);
    lockBeat.unref();
    try {
      const recovered = failRunningJobs(db, now());
      if (recovered > 0) log(`marked ${recovered} job(s) left running by a dead worker as failed (worker restarted)`);
      opts.onLocked?.();
      while (!controller.signal.aborted) {
        try {
          if (await tick()) continue; // more work may be queued: skip the wait
        } catch (err) {
          log(`tick failed: ${messageOf(err)}`);
        }
        await idle(pollMs);
      }
    } finally {
      clearInterval(lockBeat);
      try {
        releaseWorkerLock(sqlite, token);
      } catch (err) {
        log(`could not release the worker lock: ${messageOf(err)}`);
      }
    }
  }

  function stop(): void {
    try {
      if (runningId !== null && failJob(db, runningId, 'stopped', now())) log(`job ${runningId} stopped`);
    } catch (err) {
      log(`could not mark job ${runningId} stopped: ${messageOf(err)}`); // e.g. SQLITE_BUSY: still abort below
    }
    controller.abort();
  }

  return { tick, start, stop };
}
