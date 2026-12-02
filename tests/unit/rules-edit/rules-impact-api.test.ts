// The impact preview through the routes: creating a draft queues ONE `rules-impact` job, the file's sha256 comes back,
// GET /api/rules/drafts/[id] says where the impact stands (queued, running, done + summary, stale, failed), a discarded
// draft cancels its job, and the job type cannot be queued through POST /api/jobs.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { POST as applyPost } from '@/app/api/rules/drafts/[id]/apply/route';
import { DELETE as draftDelete, GET as draftGet } from '@/app/api/rules/drafts/[id]/route';
import { POST as draftsPost } from '@/app/api/rules/drafts/route';
import { POST as jobsPost } from '@/app/api/jobs/route';
import { getDbHandle } from '@/lib/db/client';
import { createWorker } from '@/worker/index';
import { makeRulesImpactJob } from '@/worker/jobs/rules-impact';
import { BASE, cardWith, ctx, json, setup, upload } from './rules-drafts-api-fixtures';
import { partialFile } from './rules-edit-fixtures';

interface Answer {
  draftId: number;
  file: Record<string, unknown>;
  impact: { status: string; code?: string; summary?: { products: number; transitions: unknown[] } };
}
const read = async (res: Response) => (await res.json()) as Answer;
const make = async (group: string) => (await read(await draftsPost(json('/api/rules/drafts', { unit: cardWith(group).unit, value: cardWith(group).value }), ctx()))).draftId;
const get = async (id: number) => read(await draftGet(new Request(`${BASE}/api/rules/drafts/${id}`), ctx({ id: String(id) })));
const runWorker = () => createWorker({ handle: getDbHandle(), handlers: { 'rules-impact': makeRulesImpactJob() }, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }).tick();
const jobsOf = () => getDbHandle().sqlite.prepare("select id, type, status, payload, error from jobs where type='rules-impact' order by id").all() as { id: number; type: string; status: string; payload: string; error: string | null }[];

describe('impact through the draft routes', () => {
  it('an uploaded file: the answer carries the sha256 of the bytes (the one in source_ref) and ONE job is queued for the draft', async () => {
    setup();
    const text = partialFile([cardWith('floral')]);
    const made = await read(await draftsPost(await upload('rules.json', text), ctx()));
    expect(made.file).toMatchObject({ fileName: 'rules.json', scope: 'partial', sha256: createHash('sha256').update(text).digest('hex') });
    const [job, ...more] = jobsOf();
    expect(more).toEqual([]);
    expect([job!.status, JSON.parse(job!.payload)]).toEqual(['queued', { draftId: made.draftId }]);
    const row = getDbHandle().sqlite.prepare('select impact_job_id, file_sha256 from rule_drafts where id=?').get(made.draftId);
    expect(row).toEqual({ impact_job_id: job!.id, file_sha256: made.file.sha256 });
  });

  it('a hand edit queues a job; a check, a blocked or an unchanged change queue none', async () => {
    setup();
    const card = cardWith('floral');
    await draftsPost(json('/api/rules/drafts', { unit: card.unit, value: card.value, check: true }), ctx());
    await draftsPost(json('/api/rules/drafts', { unit: card.unit, value: { configuration: 'Lovepop Card' } }), ctx());
    expect(jobsOf()).toEqual([]);
    await make('floral');
    expect(jobsOf()).toHaveLength(1);
  });

  it('GET: queued → done with the summary → stale once another change is applied; an applied draft keeps its impact', async () => {
    setup();
    const a = await make('floral');
    expect((await get(a)).impact).toEqual({ status: 'queued' });
    expect(await runWorker()).toBe(true);
    const { impact: done } = await get(a);
    expect(done.status).toBe('done');
    expect(done.summary).toMatchObject({ products: 0, changedProducts: 0, transitions: [], doneAffected: 0 });
    const b = await make('sized');
    await runWorker();
    await applyPost(json(`/api/rules/drafts/${b}/apply`, { reason: 'x' }), ctx({ id: String(b) }));
    expect((await get(a)).impact).toEqual({ status: 'stale' });
    expect((await get(b)).impact).toMatchObject({ status: 'done' });
  });

  it('GET: running while the job runs; failed with a code when the job failed; a missing job is queued again', async () => {
    setup();
    const a = await make('floral');
    const h = getDbHandle();
    h.sqlite.prepare("update jobs set status='running'").run();
    expect((await get(a)).impact).toEqual({ status: 'running' });
    h.sqlite.prepare("update jobs set status='failed', error='boom'").run();
    expect((await get(a)).impact).toEqual({ status: 'failed', code: 'IMPACT_JOB_FAILED' });
    h.sqlite.prepare('update rule_drafts set impact_job_id=null').run();
    expect((await get(a)).impact).toEqual({ status: 'queued' }); // no job: reading the open draft queues it again (rules-impact-self-heal.test.ts)
  });

  it('GET: a result recorded as failed keeps its code; an unreadable stored result reads as failed, never as an error', async () => {
    setup();
    const a = await make('floral');
    const h = getDbHandle();
    h.sqlite.prepare('update rule_drafts set impact_json=?').run(JSON.stringify({ status: 'failed', code: 'COMPILED_SHAPE_INVALID' }));
    expect((await get(a)).impact).toEqual({ status: 'failed', code: 'COMPILED_SHAPE_INVALID' });
    h.sqlite.prepare("update rule_drafts set impact_json='{nope'").run();
    expect((await get(a)).impact).toEqual({ status: 'failed', code: 'IMPACT_NOT_COMPUTED' });
  });

  it('discarding a draft cancels its queued job', async () => {
    setup();
    const a = await make('floral');
    const res = await draftDelete(new Request(`${BASE}/api/rules/drafts/${a}`, { method: 'DELETE' }), ctx({ id: String(a) }));
    expect(res.status).toBe(200);
    expect(jobsOf()[0]).toMatchObject({ status: 'failed', error: 'cancelled' });
    expect(await runWorker()).toBe(false);
  });

  it('POST /api/jobs refuses the type, with or without a payload', async () => {
    setup();
    for (const b of [{ type: 'rules-impact', payload: { draftId: 1 } }, { type: 'rules-impact' }]) {
      expect((await jobsPost(json('/api/jobs', b))).status).toBe(400);
    }
    expect(jobsOf()).toEqual([]);
  });
});
