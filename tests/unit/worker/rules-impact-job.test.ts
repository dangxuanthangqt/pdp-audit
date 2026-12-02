// The `rules-impact` job through the real worker on a real database: it writes the impact of an open draft into
// `rule_drafts.impact_json`, reports progress per product, writes `stale` when the rules moved on, writes nothing for a
// draft that was discarded (before or during the run), and records a stable code when the change cannot be measured.
import { describe, expect, it } from 'vitest';
import { getJob } from '@/lib/db/jobs-repo';
import { enqueueUnique } from '@/lib/jobs/enqueue';
import { CHECKING_JOB_TYPES, workerPayload } from '@/lib/jobs/job-types';
import { createRuleDraft } from '@/lib/rules/edit/create-rule-draft';
import { queueImpactJob } from '@/lib/rules/edit/impact-job-queue';
import { isDraftOpen } from '@/lib/rules/edit/impact-state';
import { runDraftImpact } from '@/lib/rules/edit/run-draft-impact';
import { applyRuleDraft } from '@/lib/rules/edit/apply-rule-draft';
import { discardDraft } from '@/lib/rules/edit/rule-drafts-store';
import { createWorker } from '@/worker/index';
import { handlers, isJobType } from '@/worker/handler-registry';
import { makeRulesImpactJob } from '@/worker/jobs/rules-impact';
import { useTempDb } from '../db/helpers/temp-db';
import { cardAt14, impactDb } from '../rules-edit/impact-fixtures';
import { cardEdit, deps } from '../rules-edit/rule-drafts-fixtures';
import type { DbHandle } from '@/lib/db/client';

const tick = (h: DbHandle) => createWorker({ handle: h, handlers: { 'rules-impact': makeRulesImpactJob() }, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }).tick();
const impactOf = (h: DbHandle, id: number) => {
  const row = h.sqlite.prepare('select impact_json, impact_job_id from rule_drafts where id=?').get(id) as { impact_json: string | null; impact_job_id: number | null };
  return { job: row.impact_job_id, json: row.impact_json === null ? null : (JSON.parse(row.impact_json) as Record<string, unknown>) };
};

describe('job type rules-impact', () => {
  const temp = useTempDb();

  async function draftWithJob(h: DbHandle, change = cardAt14()) {
    const out = createRuleDraft(h, { change, kind: 'ui', actor: 'Vi' }, deps);
    const jobId = queueImpactJob(h, out.draftId!);
    return { id: out.draftId!, jobId };
  }

  it('is a real job type with a handler, takes only {draftId}, and is not a checking job', () => {
    expect(isJobType('rules-impact')).toBe(true);
    expect(handlers['rules-impact']).toBeTypeOf('function');
    expect(CHECKING_JOB_TYPES.has('rules-impact')).toBe(false);
    expect(workerPayload('rules-impact', { draftId: 3 })).toEqual({ draftId: 3 });
    for (const bad of [{}, { draftId: 0 }, { draftId: '3' }, { draftId: 3, extra: 1 }]) expect(() => workerPayload('rules-impact', bad)).toThrow(/Invalid rules-impact job payload/);
  });

  it('one job per draft: a second enqueue for the same draft is a duplicate', async () => {
    const h = await impactDb(temp);
    const { id, jobId } = await draftWithJob(h);
    const again = enqueueUnique(h, 'rules-impact', { draftId: id });
    expect([again.status, again.status === 'duplicate' && again.job.id]).toEqual(['duplicate', jobId]);
  });

  it('computes the impact: impact_json done with the summary, job done, progress at 5/5', async () => {
    const h = await impactDb(temp);
    const { id, jobId } = await draftWithJob(h);
    expect(await tick(h)).toBe(true);
    const job = getJob(h.db, jobId)!;
    expect([job.status, job.progressCurrent, job.progressTotal]).toEqual(['done', 5, 5]);
    const { json } = impactOf(h, id);
    expect(json).toMatchObject({ status: 'done', baseVersion: 1, summary: { products: 5, changedProducts: 1 } });
    expect(job.result).toMatchObject({ outcome: 'done' });
  });

  it('the rules moved on since the draft was made → stale, nothing measured', async () => {
    const h = await impactDb(temp);
    const { id } = await draftWithJob(h);
    const other = createRuleDraft(h, { change: cardEdit('sized'), kind: 'ui', actor: 'Vi' }, deps);
    applyRuleDraft(h, other.draftId!, 'moves the rules version', deps);
    await tick(h);
    expect(impactOf(h, id).json).toEqual({ status: 'stale' });
  });

  it('a draft discarded before the job runs: the job is cancelled and never runs', async () => {
    const h = await impactDb(temp);
    const { id, jobId } = await draftWithJob(h);
    discardDraft(h, id);
    expect(getJob(h.db, jobId)).toMatchObject({ status: 'failed', error: 'cancelled' });
    expect(await tick(h)).toBe(false);
    expect(impactOf(h, id).json).toBeNull();
  });

  it('a draft that is no longer open when the job runs: the job ends and writes nothing', async () => {
    const h = await impactDb(temp);
    const { id, jobId } = await draftWithJob(h);
    h.sqlite.prepare("update rule_drafts set status='discarded' where id=?").run(id); // discarded elsewhere, job row untouched
    await tick(h);
    expect(getJob(h.db, jobId)).toMatchObject({ status: 'done', result: { outcome: 'skipped' } });
    expect(impactOf(h, id).json).toBeNull();
  });

  it('discarded during the run: the result is dropped, nothing is written', async () => {
    const h = await impactDb(temp);
    const { id } = await draftWithJob(h);
    let calls = 0;
    const outcome = await runDraftImpact(h, id, { progress: () => { calls += 1; }, stillWanted: () => calls < 2 }, deps);
    expect(outcome).toBe('skipped');
    expect(impactOf(h, id).json).toBeNull();
  });

  it('really discarded during the run: discardDraft in a progress report, the real stillWanted → skipped, nothing written', async () => {
    const h = await impactDb(temp);
    const { id } = await draftWithJob(h);
    let discarded = false;
    const outcome = await runDraftImpact(h, id, {
      progress: () => {
        if (!discarded) discardDraft(h, id);
        discarded = true;
      },
      stillWanted: () => isDraftOpen(h, id),
    }, deps);
    expect([discarded, outcome]).toEqual([true, 'skipped']);
    expect(impactOf(h, id).json).toBeNull();
  });

  it('an unknown draft: the job ends skipped, no error', async () => {
    const h = await impactDb(temp);
    const job = enqueueUnique(h, 'rules-impact', { draftId: 999 });
    await tick(h);
    expect(job.status === 'created' && getJob(h.db, job.job.id)).toMatchObject({ status: 'done', result: { outcome: 'skipped' } });
  });

  it('a stored change that is no longer applicable is recorded as failed with a code', async () => {
    const h = await impactDb(temp);
    const { id } = await draftWithJob(h);
    h.sqlite.prepare('update rule_drafts set candidate_json=? where id=?').run(JSON.stringify({ kind: 'unit', unit: 'product-types/lovepop-card', value: { configuration: 'Lovepop Card' } }), id);
    await tick(h);
    expect(impactOf(h, id).json).toEqual({ status: 'failed', code: 'DRAFT_BLOCKED' });
  });

  it('a stored change that cannot be read is recorded as failed DRAFT_CORRUPT', async () => {
    const h = await impactDb(temp);
    const { id } = await draftWithJob(h);
    h.sqlite.prepare("update rule_drafts set candidate_json='not json' where id=?").run(id);
    await tick(h);
    expect(impactOf(h, id).json).toEqual({ status: 'failed', code: 'DRAFT_CORRUPT' });
  });
});
