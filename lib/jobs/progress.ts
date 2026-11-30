// Job progress plumbing.
//
// tolerantProgress (follow-up R1 of group A): a progress write that hits a transient error (SQLITE_BUSY while the web
// process holds a long write, a WAL checkpoint) is logged and skipped, like a heartbeat; only MAX_PROGRESS_FAILURES
// failures in a row stop the job. A write that touches 0 rows still means the job was lost (failed or stopped).
//
// jobNotifier: the scan / season code reports progress as Python's message strings ("  [3/40] handle",
// "Collection list 2/5: xmas", "  page 4: 1000 products"); the step counter is read from those known shapes only,
// so a 429 notice such as "retry 1/4" never moves the bar.

import type { NotifyFn } from '@/lib/domain/injectables';

export const MAX_PROGRESS_FAILURES = 3;

export interface ProgressUpdate {
  current: number;
  total?: number | null;
  message?: string | null;
}

const messageOf = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/**
 * Wrap a progress write. `write` returns false when the job is no longer running: `lost()` is called (it must throw).
 * A thrown write is skipped while fewer than MAX_PROGRESS_FAILURES happened in a row; the next one calls `failed()`.
 */
export function tolerantProgress(opts: {
  write: (p: ProgressUpdate) => boolean;
  lost: () => never;
  failed: (err: Error) => never;
  log: (message: string) => void;
  label: string;
}): (p: ProgressUpdate) => void {
  let failures = 0;
  return (p) => {
    let ok: boolean;
    try {
      ok = opts.write(p);
    } catch (err) {
      failures += 1;
      if (failures < MAX_PROGRESS_FAILURES) {
        opts.log(`progress update failed for ${opts.label} (${failures}/${MAX_PROGRESS_FAILURES}): ${messageOf(err)}; skipped`);
        return;
      }
      opts.failed(new Error(`progress update failed ${failures} consecutive times (last: ${messageOf(err)})`));
    }
    failures = 0;
    if (!ok) opts.lost();
  };
}

/** What a handler gets from the worker (worker/handler-registry.ts JobContext). */
export interface ProgressSink {
  signal: AbortSignal;
  progress(current: number, total?: number | null, message?: string | null): void;
}

/** The handler was told to stop (worker stopping or job lost): thrown at the next progress report. */
export class JobStopped extends Error {
  constructor() {
    super('stopped');
    this.name = 'JobStopped';
  }
}

const STEP = /^\s*(?:\[(\d+)\/(\d+)\]|(?:Collection list|Flash Sale badge) (\d+)\/(\d+):)/;
const PAGE = /^\s*page (\d+):/;

/** A NotifyFn for lib code that writes job progress; throws JobStopped once the job's signal fired. */
export function jobNotifier(ctx: ProgressSink): NotifyFn {
  let current = 0;
  let total: number | null = null;
  return (message) => {
    if (ctx.signal.aborted) throw new JobStopped();
    const step = STEP.exec(message);
    const page = PAGE.exec(message);
    if (step) {
      current = Number(step[1] ?? step[3]);
      total = Number(step[2] ?? step[4]);
    } else if (page) {
      current = Number(page[1]);
      total = null;
    }
    ctx.progress(current, total, message.trim());
  };
}
