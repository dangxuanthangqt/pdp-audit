// The CLI runs its work through the same queue as the web app: it enqueues a job, then waits for it. When no worker
// has beaten its heartbeat in the last 3 min (or the lock holder's pid is gone), the CLI takes the worker lock itself, recovers jobs a dead worker left
// `running` (they fail "worker restarted"; a failed job is never claimed again) and runs the queue in-process until
// its job ends. Either way only one job runs at a time.

import type { DbHandle } from '@/lib/db/client';
import { failRunningJobs, getJob } from '@/lib/db/jobs-repo';
import type { JobRow } from '@/lib/db/schema/jobs';
import { nowIso } from '@/lib/db/time';
import { acquireWorkerLock, releaseWorkerLock, touchWorkerLock, WorkerLockError } from '@/lib/db/worker-lock';

/**
 * A worker lock heartbeat younger than this means a worker process is running: the CLI waits for it. The worker beats
 * every 10 s from a timer, so a synchronous stretch delays the beat: the longest one known is the Odoo workbook parse
 * (~2.3 s of blocked event loop on the real 6 MB export, docs/dev-setup.md "Odoo export: worker only"). 3 min is far
 * above that, and a crashed worker is still taken over at once (its pid is gone; lib/db/worker-lock.ts).
 */
export const WORKER_FRESH_MS = 3 * 60_000;

export interface InlineWorker {
  /** Claim and run at most one job; true when one ran. */
  tick(): Promise<boolean>;
  stop(): void;
}

export interface RunToEndOptions {
  /** Builds the in-process worker (worker/index.ts createWorker) when no worker is alive. */
  makeWorker: () => InlineWorker;
  /** Called with the job row whenever its status or progress changes. */
  onUpdate?: (job: JobRow) => void;
  /** Aborting stops the in-process worker (its running job fails "stopped"). */
  signal?: AbortSignal;
  pollMs?: number;
  freshMs?: number;
  log?: (message: string) => void;
}

const isTerminal = (j: JobRow | undefined): boolean => !j || j.status === 'done' || j.status === 'failed';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Wait for job `id` to end, running the queue in-process when no worker is alive. Resolves with the final row. */
export async function runJobToEnd(h: DbHandle, id: number, opts: RunToEndOptions): Promise<JobRow> {
  const pollMs = opts.pollMs ?? 500;
  const log = opts.log ?? (() => undefined);
  let last = '';
  const report = () => {
    const j = getJob(h.db, id);
    const sig = j ? `${j.status}|${j.progressCurrent}|${j.progressTotal}|${j.progressMessage}` : 'gone';
    if (j && sig !== last) opts.onUpdate?.(j);
    last = sig;
    return j;
  };
  const watcher = setInterval(report, pollMs);
  try {
    for (;;) {
      if (isTerminal(report())) break;
      if (opts.signal?.aborted) throw new Error('stopped');
      let token: string;
      try {
        token = acquireWorkerLock(h.sqlite, new Date(), opts.freshMs ?? WORKER_FRESH_MS);
      } catch (e) {
        if (!(e instanceof WorkerLockError)) throw e;
        await wait(pollMs); // a worker is alive: it will run the job
        continue;
      }
      await runQueueUntil(h, id, token, opts, log);
    }
  } finally {
    clearInterval(watcher);
  }
  const final = getJob(h.db, id);
  if (!final) throw new Error(`job ${id} disappeared`);
  if (final.status === 'done' || final.status === 'failed') opts.onUpdate?.(final);
  return final;
}

async function runQueueUntil(h: DbHandle, id: number, token: string, opts: RunToEndOptions, log: (m: string) => void): Promise<void> {
  const lockBeat = setInterval(() => {
    try {
      touchWorkerLock(h.sqlite, token);
    } catch (e) {
      log(`lock heartbeat failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, 10_000);
  const worker = opts.makeWorker();
  const stop = () => worker.stop();
  opts.signal?.addEventListener('abort', stop, { once: true });
  try {
    const recovered = failRunningJobs(h.db, nowIso());
    if (recovered > 0) log(`marked ${recovered} job(s) left running by a dead worker as failed (worker restarted)`);
    let idle = 0;
    while (!isTerminal(getJob(h.db, id)) && !opts.signal?.aborted) {
      if (await worker.tick()) idle = 0;
      else if (++idle > 3) throw new Error(`job ${id} could not be claimed (status ${getJob(h.db, id)?.status ?? 'gone'})`);
      else await wait(opts.pollMs ?? 500);
    }
  } finally {
    opts.signal?.removeEventListener('abort', stop);
    clearInterval(lockBeat);
    releaseWorkerLock(h.sqlite, token);
  }
}
