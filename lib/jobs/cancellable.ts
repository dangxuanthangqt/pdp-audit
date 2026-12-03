// Which jobs can be cancelled, as pure rules (no database import: the UI uses them too).
// A cancelled job is a `failed` row whose error is JOB_CANCELLED: no extra status, so no migration.

export const JOB_CANCELLED = 'cancelled';

/**
 * Types that may be cancelled while RUNNING: they save what they read in small steps (one product, one page, one area)
 * and look at their stop signal at every progress report, so a stop keeps what was already saved. Left out on purpose:
 * `odoo-load` and `image-import` (one write transaction), `check-access` and `holidays` (short), `rules-impact`
 * (cancelled by discarding its draft). A job that is still waiting can be cancelled whatever its type.
 */
export const CANCELLABLE_RUNNING_TYPES = ['catalog', 'scan', 'check', 'season', 'image-prepare'] as const;

export function canCancelJob(job: { type: string; status: string }): boolean {
  if (job.status === 'queued') return true;
  return job.status === 'running' && (CANCELLABLE_RUNNING_TYPES as readonly string[]).includes(job.type);
}

export const isCancelledJob = (job: { status: string; error: string | null }): boolean =>
  job.status === 'failed' && job.error === JOB_CANCELLED;
