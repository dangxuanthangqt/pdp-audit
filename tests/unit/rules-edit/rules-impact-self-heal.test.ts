// A draft whose impact job was never queued (the queue refused once), whose job row is gone, or whose job ended without
// a result must not read "not computed" for ever: reading an OPEN draft queues the job again (one job at a time: the
// queue refuses a duplicate while one waits or runs). An unreadable stored result and a failed job are NOT queued again
// (that would loop). A result is validated before it is written, so a bad summary fails the job loudly.
import { describe, expect, it } from 'vitest';
import { POST as applyPost } from '@/app/api/rules/drafts/[id]/apply/route';
import { GET as draftGet } from '@/app/api/rules/drafts/[id]/route';
import { POST as draftsPost } from '@/app/api/rules/drafts/route';
import { getDbHandle } from '@/lib/db/client';
import { doneImpact, recordImpact } from '@/lib/rules/edit/impact-state';
import type { ImpactSummary } from '@/lib/rules/edit/impact-summary';
import { BASE, cardWith, ctx, json, setup } from './rules-drafts-api-fixtures';

type Impact = { status: string; code?: string };
const make = async (group = 'floral') => ((await (await draftsPost(json('/api/rules/drafts', { unit: cardWith(group).unit, value: cardWith(group).value }), ctx())).json()) as { draftId: number }).draftId;
const impactOf = async (id: number) => ((await (await draftGet(new Request(`${BASE}/api/rules/drafts/${id}`), ctx({ id: String(id) }))).json()) as { impact: Impact }).impact;
const sql = (text: string, ...params: unknown[]) => getDbHandle().sqlite.prepare(text).run(...params);
const jobs = () => getDbHandle().sqlite.prepare("select id, status from jobs where type='rules-impact' order by id").all() as { id: number; status: string }[];
const jobIdOf = (id: number) => (getDbHandle().sqlite.prepare('select impact_job_id as j from rule_drafts where id=?').get(id) as { j: number | null }).j;

describe('reading an open draft heals a job that is not there', () => {
  it('no job id on the draft: queued again, the id remembered, and a second read adds no second job', async () => {
    setup();
    const id = await make();
    sql('update rule_drafts set impact_job_id=null');
    sql("delete from jobs where type='rules-impact'");
    expect(await impactOf(id)).toEqual({ status: 'queued' });
    expect(jobs()).toHaveLength(1);
    expect(jobIdOf(id)).toBe(jobs()[0]!.id);
    expect(await impactOf(id)).toEqual({ status: 'queued' });
    expect(jobs()).toHaveLength(1);
  });

  it('the job row is gone: queued again', async () => {
    setup();
    const id = await make();
    sql("delete from jobs where type='rules-impact'");
    expect(await impactOf(id)).toEqual({ status: 'queued' });
    expect(jobs()).toHaveLength(1);
  });

  it('the job is done but left no result: queued again with a new job', async () => {
    setup();
    const id = await make();
    sql("update jobs set status='done' where type='rules-impact'");
    expect(await impactOf(id)).toEqual({ status: 'queued' });
    expect(jobs().map((j) => j.status)).toEqual(['done', 'queued']);
  });

  it('is not queued again: a failed job (it says so), an unreadable stored result (no loop), an applied draft', async () => {
    setup();
    const a = await make();
    sql("update jobs set status='failed', error='boom' where type='rules-impact'");
    expect(await impactOf(a)).toEqual({ status: 'failed', code: 'IMPACT_JOB_FAILED' });
    sql("update rule_drafts set impact_json='{nope' where id=?", a);
    expect(await impactOf(a)).toEqual({ status: 'failed', code: 'IMPACT_NOT_COMPUTED' });
    expect(await impactOf(a)).toEqual({ status: 'failed', code: 'IMPACT_NOT_COMPUTED' });
    expect(jobs()).toHaveLength(1);

    const b = await make('sized');
    await applyPost(json(`/api/rules/drafts/${b}/apply`, { reason: 'x' }), ctx({ id: String(b) }));
    sql("delete from jobs where id=(select impact_job_id from rule_drafts where id=?)", b);
    expect(await impactOf(b)).toEqual({ status: 'failed', code: 'IMPACT_NOT_COMPUTED' });
    expect(jobs()).toHaveLength(1);
  });
});

describe('recordImpact validates what it writes', () => {
  const summary = (over: Record<string, unknown> = {}) => ({ products: 1, changedProducts: 0, transitions: [], byArea: { price: 0, name: 0, desc: 0 }, doneAffected: 0, ms: 1, ...over }) as ImpactSummary;

  it('writes a good result', async () => {
    setup();
    const id = await make();
    expect(recordImpact(getDbHandle(), id, doneImpact(1, summary()))).toBe(true);
    expect(await impactOf(id)).toMatchObject({ status: 'done' });
  });

  it('throws on a summary that would read back as unreadable (a key JSON drops, a wrong type) and writes nothing', async () => {
    setup();
    const id = await make();
    const lost = summary({ transitions: [{ item: 'x', from: 'PASS', to: 'FAIL', count: 1, examples: [{ handle: 'h', sku: undefined, title: 't', done: false }] }] });
    expect(() => recordImpact(getDbHandle(), id, doneImpact(1, lost))).toThrow();
    expect(() => recordImpact(getDbHandle(), id, doneImpact(1, summary({ products: 'many' })))).toThrow();
    expect(getDbHandle().sqlite.prepare('select impact_json as j from rule_drafts where id=?').get(id)).toEqual({ j: null });
  });
});
