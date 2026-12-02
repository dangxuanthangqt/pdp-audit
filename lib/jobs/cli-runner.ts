// What every CLI command (scripts/cli/commands-*.ts) gets: the database, a printer, and `runJob`, which puts the work
// on the same queue as the web app and waits for it, running the queue in-process when no worker is alive
// (run-inline.ts). The worker factory is passed in by scripts/cli.ts, so lib code does not import the worker.

import type { DbHandle } from '@/lib/db/client';
import type { JobRow } from '@/lib/db/schema/jobs';
import { enqueueUnique } from './enqueue';
import { parseProgressDetail } from './scan-progress-detail';
import { runJobToEnd, type InlineWorker } from './run-inline';

export interface CliContext {
  handle: DbHandle;
  print(message: string): void;
  /** Queue a job (or follow the same one already queued) and wait for its end. Null when the rules refuse it. */
  runJob(type: string, payload: unknown, opts?: { verbose?: boolean }): Promise<JobRow | null>;
}

export interface CliCommand {
  name: string;
  help: string;
  /** Exit code (Python cli: 0 ok, 1 failed, 2 Odoo / rules problem). */
  run(args: string[], ctx: CliContext): Promise<number>;
}

/** What `-v` prints for a progress message: a scan's JSON detail as the old "  [i/n] handle" line, anything else as it is. */
export function verboseProgressLine(message: string, total: number | null): string {
  const detail = parseProgressDetail(message);
  return detail ? `  [${detail.done}/${total ?? '?'}] ${detail.handle}` : message;
}

export function makeCliContext(
  handle: DbHandle, print: (m: string) => void, makeWorker: (log: (m: string) => void) => InlineWorker, signal?: AbortSignal,
): CliContext {
  return {
    handle,
    print,
    async runJob(type, payload, opts = {}) {
      const res = enqueueUnique(handle, type, payload, { createdBy: 'cli' });
      if (res.status === 'rules-invalid') {
        print('RULE FILES HAVE ERRORS (fix them first):');
        for (const line of res.errors) print(`  ${line}`);
        return null;
      }
      if (res.status === 'duplicate') print(`The same job #${res.job.id} is already ${res.job.status}; following it.`);
      let lastMessage = '';
      return runJobToEnd(handle, res.job.id, {
        signal,
        makeWorker: () => makeWorker((m) => (opts.verbose ? print(`[worker] ${m}`) : undefined)),
        onUpdate: (job) => {
          if (job.status === 'queued' && !lastMessage) print(`Job #${job.id} queued; waiting for the worker …`);
          const msg = job.progressMessage ?? '';
          if (job.status === 'running' && msg && msg !== lastMessage && opts.verbose) print(verboseProgressLine(msg, job.progressTotal));
          lastMessage = msg || lastMessage || job.status;
        },
        log: (m) => print(m),
      });
    },
  };
}

/** The job's result object (jobs.result JSON). */
export const resultOf = <T>(job: JobRow): T => (job.result ?? {}) as T;

/** Print a failed job like Python's "SCAN FAILED: …"; returns the exit code. */
export function reportFailure(ctx: CliContext, job: JobRow | null, label: string): number | null {
  if (job === null) return 2;
  if (job.status === 'done') return null;
  const error = job.error ?? 'unknown error';
  ctx.print(`${label}: ${error}`);
  return error.startsWith('ODOO PROBLEM') || error.startsWith('The rule files have errors') ? 2 : 1;
}
