// The `rules-impact` job of a draft: queued when the draft is made (one per draft: the payload is the draft id and the
// queue refuses a second job with the same payload), cancelled when the draft is discarded. The job type is not in
// POST /api/jobs and is not a checking job (it runs the CANDIDATE rules, not the stored ones), so nothing else queues it.

import { and, eq, inArray } from 'drizzle-orm';
import type { AppDb, DbHandle } from '@/lib/db/client';
import { jobs } from '@/lib/db/schema/jobs';
import { ruleDrafts } from '@/lib/db/schema/rule-drafts';
import { nowIso } from '@/lib/db/time';
import { enqueueUnique } from '@/lib/jobs/enqueue';
import { IMPACT_CODES, type ImpactView } from './impact-state';
import type { RuleDraft } from './rule-drafts-store';


export const IMPACT_JOB_TYPE = 'rules-impact';
export const IMPACT_CANCELLED = 'cancelled';

/** Queue the impact job of an open draft and remember it on the draft; returns the job id. */
export function queueImpactJob(h: DbHandle, draftId: number, createdBy: string | null = 'web'): number {
  const res = enqueueUnique(h, IMPACT_JOB_TYPE, { draftId }, { createdBy });
  if (res.status === 'rules-invalid') throw new Error('rules-impact is not a checking job: the queue cannot refuse it for the rules');
  h.db.update(ruleDrafts).set({ impactJobId: res.job.id }).where(eq(ruleDrafts.id, draftId)).run();
  return res.job.id;
}

const QUEUE_TRIES = 3;
const QUEUE_PAUSE_MS = 50;
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * A draft was created: queue its job, but never fail the request that made it. A refusal of the queue (a busy database) is
 * tried again a few times with a short pause; when every try fails it is logged and the draft is left without a job,
 * which reading it heals (requeueUnmeasured).
 */
export async function queueImpactJobSafely(h: DbHandle, draftId: number, createdBy: string | null = 'web'): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      queueImpactJob(h, draftId, createdBy);
      return;
    } catch (err) {
      if (attempt >= QUEUE_TRIES) {
        console.error('[rules impact] could not queue the impact job of draft', draftId, err);
        return;
      }
      await pause(QUEUE_PAUSE_MS * attempt);
    }
  }
}

/**
 * Reading an OPEN draft whose impact has no stored result and whose job is not there (no job id, the job row gone, or the
 * job ended "done" without writing a result: impactView says IMPACT_NOT_COMPUTED) queues the job again, so a draft is
 * never left "not computed" for ever; the queue refuses a duplicate while one waits or runs. An unreadable stored result
 * (impact_json is not null) and a failed job are NOT queued again: that would loop. Returns the view to answer with.
 */
export function requeueUnmeasured(h: DbHandle, draft: Pick<RuleDraft, 'id' | 'status' | 'impactJson'>, view: ImpactView): ImpactView {
  if (draft.status !== 'open' || draft.impactJson !== null || view.status !== 'failed' || view.code !== IMPACT_CODES.notComputed) return view;
  try {
    queueImpactJob(h, draft.id);
    return { status: 'queued' };
  } catch (err) {
    console.error('[rules impact] could not queue the impact job again for draft', draft.id, err);
    return view;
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
