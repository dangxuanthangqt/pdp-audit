// The import screen reads the draft routes through zod schemas (review/draft-api-types.ts). This runs the real routes
// (real database in a temp folder, real worker for the impact) and parses what they answer, so the shapes the screen
// relies on are the shapes the server sends, not the ones the plan assumed.
import { describe, expect, it } from 'vitest';
import { POST as applyPost } from '@/app/api/rules/drafts/[id]/apply/route';
import { GET as draftGet } from '@/app/api/rules/drafts/[id]/route';
import { POST as draftsPost } from '@/app/api/rules/drafts/route';
import { ApplyResult, CheckResult, DraftState } from '@/components/features/rules-edit/review/draft-api-types';
import { REASON_MAX } from '@/components/features/rules-edit/review/reason-field';
import { MAX_REASON_LENGTH } from '@/lib/rules/edit/apply-rule-draft';
import { getDbHandle } from '@/lib/db/client';
import { createWorker } from '@/worker/index';
import { makeRulesImpactJob } from '@/worker/jobs/rules-impact';
import { BASE, cardWith, ctx, json, setup, upload } from '../rules-edit/rules-drafts-api-fixtures';
import { entryOf, partialFile, realFileJson } from '../rules-edit/rules-edit-fixtures';

const check = async (name: string, text: string) => draftsPost(await upload(name, text), ctx());
const state = async (id: number) => DraftState.parse(await (await draftGet(new Request(`${BASE}/api/rules/drafts/${id}`), ctx({ id: String(id) }))).json());
const runWorker = () => createWorker({ handle: getDbHandle(), handlers: { 'rules-impact': makeRulesImpactJob() }, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }).tick();

describe('draft routes, as the import screen parses them', () => {
  it('a valid partial file: a draft with its difference, the file facts and the sha256', async () => {
    setup();
    const res = await check('rules.json', partialFile([cardWith('floral')]));
    expect(res.status).toBe(201);
    const result = CheckResult.parse(await res.json());
    expect(result).toMatchObject({ canApply: true, nothingChanged: false, blocking: [], file: { fileName: 'rules.json', scope: 'partial' } });
    expect(result.draftId).toBeTypeOf('number');
    expect(result.file?.sha256).toMatch(/^[0-9a-f]{64}$/);
    const [unit] = result.diff;
    expect(unit).toMatchObject({ unit: 'product-types/lovepop-card', change: 'changed' });
    expect(unit!.leaves.some((l) => l.path === 'group' && l.old === 'card' && l.new === 'floral')).toBe(true);
  });

  it('a file with a wrong value: no draft, the blocking issues with their sentence, place and place in the file', async () => {
    setup();
    const bad = cardWith('cards');
    const res = await check('bad.json', partialFile([bad]));
    expect(res.status).toBe(200);
    const result = CheckResult.parse(await res.json());
    expect(result).toMatchObject({ draftId: null, canApply: false });
    const [issue] = result.blocking;
    expect(issue).toMatchObject({ severity: 'error', unit: 'product-types/lovepop-card', sentence: { key: 'ruleIssues.zod.invalid_value' } });
    expect(issue!.location.filePointer).toMatch(/^units\[0\]\.value\.group/);
    expect(issue!.location.technical).toContain('group');
  });

  it('a full file that leaves a product type out: that unit is removed as a whole (a leaf with no new value), with its warnings', async () => {
    setup();
    const file = realFileJson();
    const text = JSON.stringify({ ...file, scope: 'full', units: file.units.filter((u) => u.unit !== 'product-types/lovepop-card-pack') });
    const result = CheckResult.parse(await (await check('full.json', text)).json());
    expect(result).toMatchObject({ canApply: true, file: { scope: 'full' } });
    expect(result.draftId).toBeTypeOf('number');
    expect(result.diff).toHaveLength(1);
    const [leaf] = result.diff[0]!.leaves;
    expect(result.diff[0]).toMatchObject({ unit: 'product-types/lovepop-card-pack', change: 'removed' });
    expect(leaf).toMatchObject({ path: '', old: { configuration: 'Lovepop Card Pack' } });
    expect(leaf!.new).toBeUndefined();
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('a file equal to the rules in use: nothing changed, no draft', async () => {
    setup();
    const same = partialFile([entryOf(realFileJson(), 'product-types/lovepop-card')]);
    const result = CheckResult.parse(await (await check('same.json', same)).json());
    expect(result).toMatchObject({ draftId: null, nothingChanged: true, diff: [] });
  });

  it('GET: queued, then done with the summary once the worker has run; apply answers the change set and the backup', async () => {
    setup();
    const made = CheckResult.parse(await (await check('rules.json', partialFile([cardWith('floral')]))).json());
    const id = made.draftId!;
    expect(await state(id)).toMatchObject({ draft: { id, status: 'open' }, now: { stale: false }, impact: { status: 'queued' } });
    expect(await runWorker()).toBe(true);
    const done = await state(id);
    expect(done.impact.status).toBe('done');
    const res = await applyPost(json(`/api/rules/drafts/${id}/apply`, { reason: 'a reason' }), ctx({ id: String(id) }));
    const applied = ApplyResult.parse(await res.json());
    expect(applied.changeSetId).toBeGreaterThan(0);
    expect(applied.backup).toBeTypeOf('string');
    expect(await state(id)).toMatchObject({ draft: { status: 'applied' }, now: null });
  });
});

describe('limits copied to the client', () => {
  it('the reason limit of the dialog is the one the apply route enforces', () => {
    expect(REASON_MAX).toBe(MAX_REASON_LENGTH);
  });
});
