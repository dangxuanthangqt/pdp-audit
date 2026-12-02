import type { DbHandle } from '@/lib/db/client';
import type { JobRow } from '@/lib/db/schema/jobs';
import { IMAGE_JOB_TYPES } from '@/lib/image-check/job-payloads';
import { PHASE05_JOB_TYPES } from '@/lib/jobs/job-types';
import { makeCatalogJob } from './jobs/catalog';
import { makeCheckAccessJob } from './jobs/check-access';
import { makeMembersJob } from './jobs/members';
import { makeHolidaysJob } from './jobs/holidays';
import { makeImageImportJob } from './jobs/image-import';
import { makeImagePrepareJob } from './jobs/image-prepare';
import { makeOdooLoadJob } from './jobs/odoo-load';
import { makeRulesImpactJob } from './jobs/rules-impact';
import { makeCheckJob, makeScanJob } from './jobs/scan';
import { makeSeasonJob } from './jobs/season';

// Phases 05 and 09 add their job types here and register a handler for each.
export const JOB_TYPES = ['noop', ...PHASE05_JOB_TYPES, ...IMAGE_JOB_TYPES] as const;
export type JobType = (typeof JOB_TYPES)[number];

export interface JobContext {
  job: JobRow;
  handle: DbHandle;
  /** Aborted when the worker is stopping; long handlers must honour it. */
  signal: AbortSignal;
  progress(current: number, total?: number | null, message?: string | null): void;
}

export type Handler = (ctx: JobContext) => Promise<unknown>;
/** A worker may run with a subset (tests); a claimed job whose type has no handler fails with a clear message. */
export type HandlerRegistry = Partial<Record<JobType, Handler>>;

export function isJobType(type: string): type is JobType {
  return (JOB_TYPES as readonly string[]).includes(type);
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    }
    signal.addEventListener('abort', done, { once: true });
  });
}

/** Smoke-test job. Optional payload `{ sleepMs }` keeps it running (heartbeat / stop tests). */
const noop: Handler = async ({ job, signal, progress }) => {
  const payload = job.payload as { sleepMs?: unknown } | null;
  const sleepMs = typeof payload?.sleepMs === 'number' ? payload.sleepMs : 0;
  if (sleepMs > 0) await sleep(sleepMs, signal);
  progress(1, 1, 'noop');
  return { ok: true };
};

export const handlers: HandlerRegistry = {
  noop,
  // phase 05
  catalog: makeCatalogJob(),
  scan: makeScanJob(),
  check: makeCheckJob(),
  season: makeSeasonJob(),
  holidays: makeHolidaysJob(),
  'check-access': makeCheckAccessJob(),
  members: makeMembersJob(),
  'odoo-load': makeOdooLoadJob(),
  'rules-impact': makeRulesImpactJob(),
  // phase 09
  'image-prepare': makeImagePrepareJob(),
  'image-import': makeImageImportJob(),
};
