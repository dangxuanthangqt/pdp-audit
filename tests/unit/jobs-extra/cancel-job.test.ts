// cancelJobRow: one conditional UPDATE. A waiting job of any type and a running job of an allowed type end as failed
// "cancelled"; a running job of another type, a finished job and an unknown id are refused and left as they were; a job
// that finished just before the UPDATE is never overwritten. cancelImpactJob (draft discard) goes through the same function.
import { describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { getJob } from '@/lib/db/jobs-repo';
import { CANCELLABLE_RUNNING_TYPES, canCancelJob, isCancelledJob, JOB_CANCELLED } from '@/lib/jobs/cancellable';
import { cancelJobRow } from '@/lib/jobs/cancel-job';
import { cancelImpactJob, IMPACT_CANCELLED } from '@/lib/rules/edit/impact-job-queue';
import { useTempDb } from '../db/helpers/temp-db';

function addJob(h: DbHandle, type: string, status: string): number {
  const running = status === 'running';
  const ended = status === 'done' || status === 'failed';
  const res = h.sqlite
    .prepare('insert into jobs(type, status, progress_current, progress_total, created_at, started_at, finished_at, result) values (?,?,?,?,?,?,?,?)')
    .run(type, status, running ? 3 : 0, running ? 10 : null, '2026-12-03T00:00:00Z', running || ended ? '2026-12-03T00:01:00Z' : null,
      ended ? '2026-12-03T00:02:00Z' : null, status === 'done' ? '{"ok":true}' : null);
  return Number(res.lastInsertRowid);
}

describe('cancelJobRow', () => {
  const temp = useTempDb();

  it('cancels a waiting job of any type', () => {
    const h = temp.open();
    for (const type of ['scan', 'odoo-load', 'image-import', 'rules-impact', 'holidays']) {
      const id = addJob(h, type, 'queued');
      const res = cancelJobRow(h.db, id, CANCELLABLE_RUNNING_TYPES);
      expect(res.ok && res.job).toMatchObject({ id, status: 'failed', error: JOB_CANCELLED });
      expect(getJob(h.db, id)).toMatchObject({ status: 'failed', error: JOB_CANCELLED });
      expect(getJob(h.db, id)!.finishedAt).not.toBeNull();
    }
  });

  it.each(CANCELLABLE_RUNNING_TYPES)('cancels a running %s and keeps what it had reported', (type) => {
    const h = temp.open();
    const id = addJob(h, type, 'running');
    const res = cancelJobRow(h.db, id, CANCELLABLE_RUNNING_TYPES);
    expect(res.ok).toBe(true);
    expect(getJob(h.db, id)).toMatchObject({ status: 'failed', error: 'cancelled', progressCurrent: 3, progressTotal: 10, result: null });
  });

  it.each(['odoo-load', 'image-import', 'check-access', 'holidays', 'rules-impact', 'noop'])('refuses a running %s and leaves the row alone', (type) => {
    const h = temp.open();
    const id = addJob(h, type, 'running');
    const before = getJob(h.db, id);
    expect(cancelJobRow(h.db, id, CANCELLABLE_RUNNING_TYPES)).toEqual({ ok: false, reason: 'not-cancellable' });
    expect(getJob(h.db, id)).toEqual(before);
  });

  it.each(['done', 'failed'])('refuses a %s job: finished, row unchanged', (status) => {
    const h = temp.open();
    const id = addJob(h, 'scan', status);
    const before = getJob(h.db, id);
    expect(cancelJobRow(h.db, id, CANCELLABLE_RUNNING_TYPES)).toEqual({ ok: false, reason: 'finished' });
    expect(getJob(h.db, id)).toEqual(before);
  });

  it('says not-found for an id nobody has', () => {
    const h = temp.open();
    expect(cancelJobRow(h.db, 999, CANCELLABLE_RUNNING_TYPES)).toEqual({ ok: false, reason: 'not-found' });
  });

  it('twice: the second call finds it finished', () => {
    const h = temp.open();
    const id = addJob(h, 'scan', 'queued');
    expect(cancelJobRow(h.db, id, CANCELLABLE_RUNNING_TYPES).ok).toBe(true);
    expect(cancelJobRow(h.db, id, CANCELLABLE_RUNNING_TYPES)).toEqual({ ok: false, reason: 'finished' });
  });

  it('race: the job turned done before the UPDATE → finished, its result is not overwritten', () => {
    const h = temp.open();
    const id = addJob(h, 'scan', 'running');
    // The worker completes the job between the caller's decision to cancel and the UPDATE.
    h.sqlite.prepare("update jobs set status='done', finished_at='2026-12-03T00:09:00Z', result='{\"ok\":true}', error=null where id=?").run(id);
    expect(cancelJobRow(h.db, id, CANCELLABLE_RUNNING_TYPES)).toEqual({ ok: false, reason: 'finished' });
    expect(getJob(h.db, id)).toMatchObject({ status: 'done', finishedAt: '2026-12-03T00:09:00Z', result: { ok: true }, error: null });
  });

  it('no running types at all: only a waiting job can be cancelled', () => {
    const h = temp.open();
    const running = addJob(h, 'scan', 'running');
    const queued = addJob(h, 'scan', 'queued');
    expect(cancelJobRow(h.db, running, [])).toEqual({ ok: false, reason: 'not-cancellable' });
    expect(cancelJobRow(h.db, queued, []).ok).toBe(true);
  });
});

describe('cancellable rules (shared with the UI)', () => {
  it('canCancelJob follows the same table as the UPDATE', () => {
    expect(canCancelJob({ type: 'odoo-load', status: 'queued' })).toBe(true);
    expect(canCancelJob({ type: 'scan', status: 'running' })).toBe(true);
    expect(canCancelJob({ type: 'odoo-load', status: 'running' })).toBe(false);
    expect(canCancelJob({ type: 'scan', status: 'done' })).toBe(false);
    expect(canCancelJob({ type: 'scan', status: 'failed' })).toBe(false);
  });

  it('isCancelledJob tells "cancelled" from a real failure', () => {
    expect(isCancelledJob({ status: 'failed', error: 'cancelled' })).toBe(true);
    expect(isCancelledJob({ status: 'failed', error: 'boom' })).toBe(false);
    expect(isCancelledJob({ status: 'done', error: null })).toBe(false);
  });
});

describe('cancelImpactJob (discarding a draft) uses the same function', () => {
  const temp = useTempDb();

  const draftWithJob = (h: DbHandle, jobId: number): number =>
    Number(h.sqlite.prepare(
      "insert into rule_drafts(created_at, kind, actor, base_version, candidate_json, status, impact_job_id) values ('2026-12-03T00:00:00Z','ui','Vi',1,'{}','open',?)",
    ).run(jobId).lastInsertRowid);

  it('cancels a running rules-impact job and IMPACT_CANCELLED is still "cancelled"', () => {
    expect(IMPACT_CANCELLED).toBe('cancelled');
    const h = temp.open();
    const jobId = addJob(h, 'rules-impact', 'running');
    cancelImpactJob(h.db, draftWithJob(h, jobId));
    expect(getJob(h.db, jobId)).toMatchObject({ status: 'failed', error: 'cancelled' });
  });

  it('cancels a waiting one, leaves a finished one alone, and a draft without a job is a no-op', () => {
    const h = temp.open();
    const queued = addJob(h, 'rules-impact', 'queued');
    const done = addJob(h, 'rules-impact', 'done');
    cancelImpactJob(h.db, draftWithJob(h, queued));
    cancelImpactJob(h.db, draftWithJob(h, done));
    expect(getJob(h.db, queued)).toMatchObject({ status: 'failed', error: 'cancelled' });
    expect(getJob(h.db, done)).toMatchObject({ status: 'done', error: null });
    expect(() => cancelImpactJob(h.db, 12345)).not.toThrow();
  });
});
