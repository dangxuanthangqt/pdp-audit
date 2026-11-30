import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';
import { completeJob, failJob, failStaleJobs, getJob, nowIso, setProgress, touchHeartbeat } from '@/lib/db/jobs-repo';
import { getDbFilePath, loadLocalEnv } from '@/lib/db/paths';
import { claimNextJob } from './claim';
import { handlers as defaultHandlers, isJobType, type HandlerRegistry } from './handler-registry';

export interface WorkerOptions {
  handle: DbHandle;
  handlers?: HandlerRegistry;
  /** Queue poll interval (default 2 s). */
  pollMs?: number;
  /** Heartbeat interval while a job runs (default 10 s). */
  heartbeatMs?: number;
  /** A running job without a heartbeat for this long belongs to a dead worker (default 60 s). */
  staleMs?: number;
}

export interface Worker {
  /** Recover stale jobs, then claim and run at most one job. Resolves true when a job ran. */
  tick(): Promise<boolean>;
  /** Poll until stop() is called. */
  start(): Promise<void>;
  /** Abort the running job (marked failed "stopped") and end the poll loop. */
  stop(): void;
}

const log = (msg: string) => console.log(`[worker ${nowIso()}] ${msg}`);
const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err));

export function createWorker(opts: WorkerOptions): Worker {
  const { handle, handlers = defaultHandlers, pollMs = 2000, heartbeatMs = 10_000, staleMs = 60_000 } = opts;
  const { db, sqlite } = handle;
  const controller = new AbortController();
  let runningId: number | null = null;

  async function runJob(id: number): Promise<void> {
    const job = getJob(db, id);
    if (!job) return;
    runningId = id;
    const heartbeat = setInterval(() => {
      try {
        touchHeartbeat(db, id);
      } catch (err) {
        log(`heartbeat failed for job ${id}: ${messageOf(err)}`);
      }
    }, heartbeatMs);
    try {
      if (!isJobType(job.type)) throw new Error(`No handler registered for job type "${job.type}"`);
      const result = await handlers[job.type]({
        job,
        handle,
        signal: controller.signal,
        progress: (current, total, message) => setProgress(db, id, { current, total, message }),
      });
      if (completeJob(db, id, result)) log(`job ${id} (${job.type}) done`);
    } catch (err) {
      if (failJob(db, id, messageOf(err))) log(`job ${id} (${job.type}) failed: ${messageOf(err)}`);
    } finally {
      clearInterval(heartbeat);
      runningId = null;
    }
  }

  async function tick(): Promise<boolean> {
    const recovered = failStaleJobs(db, staleMs);
    if (recovered > 0) log(`marked ${recovered} stale running job(s) failed (worker restarted)`);
    const id = claimNextJob(sqlite, nowIso());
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
    while (!controller.signal.aborted) {
      try {
        if (await tick()) continue; // more work may be queued: skip the wait
      } catch (err) {
        log(`tick failed: ${messageOf(err)}`);
      }
      await idle(pollMs);
    }
  }

  function stop(): void {
    if (runningId !== null && failJob(db, runningId, 'stopped')) log(`job ${runningId} stopped`);
    controller.abort();
  }

  return { tick, start, stop };
}

async function main(): Promise<void> {
  loadLocalEnv();
  const file = getDbFilePath();
  const handle = openDatabase(file);
  const worker = createWorker({ handle });
  log(`started, database ${file}`);

  let stopping = false;
  const onSignal = (signal: string) => {
    if (stopping) process.exit(1); // second signal: do not wait for the handler
    stopping = true;
    log(`${signal} received, stopping`);
    worker.stop();
  };
  process.on('SIGINT', () => onSignal('SIGINT'));
  process.on('SIGTERM', () => onSignal('SIGTERM'));

  await worker.start();
  closeHandle(handle);
  log('stopped');
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(path.resolve(entry)).href) {
  main().catch((err) => {
    console.error(`[worker] fatal: ${messageOf(err)}`);
    process.exit(1);
  });
}
