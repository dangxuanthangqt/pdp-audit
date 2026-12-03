// Cancel one job with ONE conditional UPDATE (no read-then-write, so a job that finished a moment ago is never
// overwritten). The worker needs no change: every write it makes to a running job is `WHERE status='running'`
// (lib/db/jobs-repo.ts), so after this the handler stops at its next progress report (the heartbeat only aborts the job signal, which few code paths read), and
// whatever it ends with (result or error) touches 0 rows and leaves `failed` / `cancelled` as it is.

import { and, eq, inArray, or } from 'drizzle-orm';
import type { AppDb } from '@/lib/db/client';
import { jobs, type JobRow } from '@/lib/db/schema/jobs';
import { nowIso } from '@/lib/db/time';
import { JOB_CANCELLED } from './cancellable';

export type CancelFailure = 'not-found' | 'finished' | 'not-cancellable';
export type CancelResult = { ok: true; job: JobRow } | { ok: false; reason: CancelFailure };

/** Cancel job `id` when it is queued, or running with a type in `runningTypes`; otherwise say why not. */
export function cancelJobRow(db: Pick<AppDb, 'select' | 'update'>, id: number, runningTypes: readonly string[]): CancelResult {
  const stoppable = runningTypes.length > 0
    ? or(eq(jobs.status, 'queued'), and(eq(jobs.status, 'running'), inArray(jobs.type, [...runningTypes])))
    : eq(jobs.status, 'queued');
  const job = db
    .update(jobs)
    .set({ status: 'failed', finishedAt: nowIso(), error: JOB_CANCELLED })
    .where(and(eq(jobs.id, id), stoppable))
    .returning()
    .get();
  if (job) return { ok: true, job };
  const row = db.select({ status: jobs.status }).from(jobs).where(eq(jobs.id, id)).get();
  if (!row) return { ok: false, reason: 'not-found' };
  return { ok: false, reason: row.status === 'done' || row.status === 'failed' ? 'finished' : 'not-cancellable' };
}
