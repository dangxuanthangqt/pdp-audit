// The `rules-impact` job of a draft: queued when the draft is made (one per draft: the payload is the draft id and the
// queue refuses a second job with the same payload), cancelled when the draft is discarded. The job type is not in
// POST /api/jobs and is not a checking job (it runs the CANDIDATE rules, not the stored ones), so nothing else queues it.

import { and, eq, inArray } from 'drizzle-orm';
import type { AppDb, DbHandle } from '@/lib/db/client';
import { jobs } from '@/lib/db/schema/jobs';
import { ruleDrafts } from '@/lib/db/schema/rule-drafts';
import { nowIso } from '@/lib/db/time';
import { enqueueUnique } from '@/lib/jobs/enqueue';


export const IMPACT_JOB_TYPE = 'rules-impact';
export const IMPACT_CANCELLED = 'cancelled';

/** Queue the impact job of an open draft and remember it on the draft; returns the job id. */
export function queueImpactJob(h: DbHandle, draftId: number, createdBy: string | null = 'web'): number {
  const res = enqueueUnique(h, IMPACT_JOB_TYPE, { draftId }, { createdBy });
  if (res.status === 'rules-invalid') throw new Error('rules-impact is not a checking job: the queue cannot refuse it for the rules');
  h.db.update(ruleDrafts).set({ impactJobId: res.job.id }).where(eq(ruleDrafts.id, draftId)).run();
  return res.job.id;
}

/** A draft was created: queue its job, but never fail the request that made it (the draft then reads "not computed"). */
export function queueImpactJobSafely(h: DbHandle, draftId: number, createdBy: string | null = 'web'): void {
  try {
    queueImpactJob(h, draftId, createdBy);
  } catch (err) {
    console.error('[rules impact] could not queue the impact job of draft', draftId, err);
  }
}

/** The draft's job, if still queued or running, ends as failed "cancelled" (a running one notices at its next progress report). */
export function cancelImpactJob(db: Pick<AppDb, 'select' | 'update'>, draftId: number): void {
  const row = db.select({ jobId: ruleDrafts.impactJobId }).from(ruleDrafts).where(eq(ruleDrafts.id, draftId)).get();
  if (row?.jobId == null) return;
  db
    .update(jobs)
    .set({ status: 'failed', finishedAt: nowIso(), error: IMPACT_CANCELLED })
    .where(and(eq(jobs.id, row.jobId), inArray(jobs.status, ['queued', 'running'])))
    .run();
}
