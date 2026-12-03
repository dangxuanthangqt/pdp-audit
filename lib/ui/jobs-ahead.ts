// Which unfinished jobs a new job would wait behind. Pure; the queue itself is serial on the server (one job at a time).

import type { JobTiming } from './job-eta';

/** An unfinished job as GET /api/jobs?status=running,queued lists it. */
export interface ActiveJob extends JobTiming {
  id: number;
  type: string;
  status: string;
  payload: unknown;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * What the server fills in for a key the request leaves out (WORKER_PAYLOADS in lib/jobs/job-types.ts, which the browser does not
 * import: it carries the handle check). A key counts as "the same" only when the stored value is this default.
 */
const DEFAULTS: Record<string, Record<string, unknown>> = {
  scan: { fetchPdp: true, only: null },
  check: { only: null },
  catalog: { collectionsOnly: false },
  'odoo-load': { force: false, upload: null },
};

/** Keys a scan job queued before offline scans were removed may still carry, at the value they had by default. */
const REMOVED_SCAN_KEYS: Record<string, unknown> = { offline: false, gridId: null };

/**
 * True when the server would answer the request with 409 and attach to `job` instead of queueing a new one: same type, and
 * every key of either payload equal after the defaults of the job type are applied to what the request left out.
 */
function isSameRequest(job: ActiveJob, type: string, payload: Record<string, unknown>): boolean {
  if (job.type !== type) return false;
  const stored = isPlainObject(job.payload) ? job.payload : {};
  const defaults = DEFAULTS[type] ?? {};
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const keys = new Set([...Object.keys(stored), ...Object.keys(payload)]);
  return [...keys].every((key) => {
    if (type === 'scan' && key in REMOVED_SCAN_KEYS && !(key in payload) && same(stored[key], REMOVED_SCAN_KEYS[key])) return true;
    return same(stored[key], key in payload ? payload[key] : defaults[key]);
  });
}

/**
 * The jobs a new `type`/`payload` job would wait behind: the running one first, then the queued ones in queue order. Empty when
 * the same request is already unfinished: the server attaches to that job instead of queueing, so nothing new waits.
 */
export function jobsAhead(active: readonly ActiveJob[], type: string, payload: Record<string, unknown> = {}): ActiveJob[] {
  const unfinished = active.filter((job) => job.status === 'running' || job.status === 'queued');
  if (unfinished.some((job) => isSameRequest(job, type, payload))) return [];
  return unfinished
    .sort((a, b) => Number(b.status === 'running') - Number(a.status === 'running') || a.id - b.id);
}

/** Rows asked of GET /api/jobs for the unfinished jobs: the API's maximum. The list is newest first, so the oldest (the running one) is cut off only with more than this many unfinished jobs. */
export const ACTIVE_JOBS_LIMIT = 200;

/** Dispatched on `window` after a job was created, so the global strip reads the list at once instead of at its next (idle) poll. */
export const JOBS_CHANGED_EVENT = 'pdp:jobs-changed';
