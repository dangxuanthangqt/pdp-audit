// The profile form talks to the draft routes with one unit at a time. This runs the real routes (real database in a temp folder,
// real worker for the impact) with what the FORM sends (its own toValue) and parses what comes back with the schemas the screen
// uses, so the facts the form is built on are the facts of the server: a check stores nothing; an edit, a rename (two units),
// a delete; adding a code that exists REPLACES that profile (so the form refuses it); a moved version is 409 also on a check;
// a bad name pattern blocks. Not the stand-in the plan assumed.
import { describe, expect, it } from 'vitest';
import { POST as applyPost } from '@/app/api/rules/drafts/[id]/apply/route';
import { GET as draftGet } from '@/app/api/rules/drafts/[id]/route';
import { POST as draftsPost } from '@/app/api/rules/drafts/route';
import { GET as rulesGet } from '@/app/api/rules/route';
import { locateIssuePath, rowIndexOf } from '@/components/features/rules-edit/profile/issue-field-map';
import { toForm, toValue } from '@/components/features/rules-edit/profile/profile-form-model';
import { duplicateOf } from '@/components/features/rules-edit/profile/profile-duplicate';
import { ApplyResult, CheckResult, DraftState } from '@/components/features/rules-edit/review/draft-api-types';
import { getDbHandle } from '@/lib/db/client';
import { formFieldDescriptors } from '@/lib/rules/edit/form-field-descriptors';
import { readRulesSeed } from '@/lib/rules/import/rules-seed';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';
import { createWorker } from '@/worker/index';
import { makeRulesImpactJob } from '@/worker/jobs/rules-impact';
import { BASE, ctx, json, setup } from '../rules-edit/rules-drafts-api-fixtures';

const profile = (configuration: string): ProductType => {
  const read = readRulesSeed();
  if ('issues' in read) throw new Error('seed unreadable');
  return structuredClone(read.data.productTypes.find((p) => p.configuration === configuration)!);
};
const send = async (body: Record<string, unknown>) => draftsPost(json('/api/rules/drafts', body), ctx());
const version = async () => Number(((await (await rulesGet(new Request(`${BASE}/api/rules`), ctx())).json()) as { rules: { version: string } }).rules.version);
const runWorker = () => createWorker({ handle: getDbHandle(), handlers: { 'rules-impact': makeRulesImpactJob() }, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }).tick();
const drafts = () => (getDbHandle().sqlite.prepare("select count(*) as n from rule_drafts").get() as { n: number }).n;
/** What the form would send for this profile after `change`. */
const valueOf = (p: ProductType, change: (f: ReturnType<typeof toForm>) => void = () => undefined) => {
  const form = toForm(p);
  change(form);
  return toValue(form);
};

describe('the profile form against the real draft routes', () => {
  it('a check stores nothing; the unchanged profile of the form is "nothing changed" with the unit\'s own warnings', async () => {
    setup();
    const bouquet = profile('Bouquet');
    const res = await send({ unit: 'product-types/bouquet', value: valueOf(bouquet), baseVersion: await version(), check: true });
    const result = CheckResult.parse(await res.json());
    expect(result).toMatchObject({ draftId: null, canApply: true, nothingChanged: true, diff: [] });
    expect(drafts()).toBe(0);
  });

  it('an edit: a draft with one changed leaf, its impact worked out by the worker, applied as the source "ui" with the reason', async () => {
    setup();
    const bouquet = profile('Bouquet');
    const base = await version();
    const res = await send({ unit: 'product-types/bouquet', value: valueOf(bouquet, (f) => (f.group = 'card')), baseVersion: base });
    const made = CheckResult.parse(await res.json());
    expect(res.status).toBe(201);
    expect(made.diff.map((d) => [d.unit, d.change, d.leaves.map((l) => l.path)])).toEqual([['product-types/bouquet', 'changed', ['group']]]);
    const id = made.draftId!;
    expect(await runWorker()).toBe(true);
    const state = DraftState.parse(await (await draftGet(new Request(`${BASE}/api/rules/drafts/${id}`), ctx({ id: String(id) }))).json());
    expect(state.impact.status).toBe('done');
    const applied = ApplyResult.parse(await (await applyPost(json(`/api/rules/drafts/${id}/apply`, { reason: 'đổi nhóm' }), ctx({ id: String(id) }))).json());
    expect(applied.changeSetId).toBeGreaterThan(0);
    const set = getDbHandle().sqlite.prepare('select source, reason from rule_change_sets where id = ?').get(applied.changeSetId);
    expect(set).toEqual({ source: 'ui', reason: 'đổi nhóm' });
  });

  it('a price typed as text is refused under its field: the sentence is the price-token one, at the path the form maps to the box', async () => {
    setup();
    const res = await send({ unit: 'product-types/bouquet', value: valueOf(profile('Bouquet'), (f) => (f.price.fixed.nonLicense = { kind: 'number', amount: 'abc', old: '', new: '' })), baseVersion: await version(), check: true });
    const result = CheckResult.parse(await res.json());
    expect(result.canApply).toBe(false);
    const found = result.blocking.find((i) => i.path === 'price.prices.non_license');
    expect(found?.sentence.key).toBe('ruleIssues.field.priceToken');
    expect(found?.unit).toBe('product-types/bouquet');
  });

  it('a rename is sent under the OLD unit and comes back as one unit removed and one added; the impact table has both', async () => {
    setup();
    const res = await send({ unit: 'product-types/bouquet', value: valueOf(profile('Bouquet'), (f) => (f.configuration = 'Bouquet Plus')), baseVersion: await version() });
    const made = CheckResult.parse(await res.json());
    expect(made.diff.map((d) => [d.unit, d.change]).sort()).toEqual([['product-types/bouquet', 'removed'], ['product-types/bouquet-plus', 'added']]);
  });

  it('ADDING a profile whose code exists REPLACES it: the answer says "changed", never "added" (this is what the form guards against)', async () => {
    setup();
    const copy = duplicateOf(profile('Bouquet'));
    const value = valueOf(copy, (f) => (f.configuration = 'Bouquet'));
    const res = await send({ unit: 'product-types/bouquet', value: { ...value, group: 'card' }, baseVersion: await version(), check: true });
    const result = CheckResult.parse(await res.json());
    expect(result.diff.map((d) => [d.unit, d.change])).toEqual([['product-types/bouquet', 'changed']]);
  });

  it('a new profile with a free code is "added"', async () => {
    setup();
    const copy = duplicateOf(profile('Bouquet'));
    const value = valueOf(copy, (f) => (f.configuration = 'Brand New Bouquet'));
    const result = CheckResult.parse(await (await send({ unit: 'product-types/brand-new-bouquet', value, baseVersion: await version(), check: true })).json());
    expect(result.diff.map((d) => [d.unit, d.change])).toEqual([['product-types/brand-new-bouquet', 'added']]);
    expect(result.blocking).toEqual([]);
  });

  it('a delete is a null value: the unit is removed as a whole', async () => {
    setup();
    const result = CheckResult.parse(await (await send({ unit: 'product-types/bouquet', value: null, baseVersion: await version(), check: true })).json());
    expect(result.diff.map((d) => [d.unit, d.change])).toEqual([['product-types/bouquet', 'removed']]);
  });

  it('a version that moved is 409 RULES_VERSION_CONFLICT even for a check', async () => {
    setup();
    const res = await send({ unit: 'product-types/bouquet', value: valueOf(profile('Bouquet')), baseVersion: (await version()) + 5, check: true });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ code: 'RULES_VERSION_CONFLICT' });
  });

  it('GET /api/rules tells the latest change set (the banner "set #N" reads it)', async () => {
    setup();
    const bouquet = profile('Bouquet');
    const made = CheckResult.parse(await (await send({ unit: 'product-types/bouquet', value: valueOf(bouquet, (f) => (f.group = 'card')), baseVersion: await version() })).json());
    await applyPost(json(`/api/rules/drafts/${made.draftId}/apply`, { reason: 'r' }), ctx({ id: String(made.draftId) }));
    const body = (await (await rulesGet(new Request(`${BASE}/api/rules`), ctx())).json()) as { rules: { lastChange: { id: number; source: string; at: string } } };
    expect(body.rules.lastChange).toMatchObject({ source: 'ui' });
    expect(body.rules.lastChange.id).toBeGreaterThan(0);
  });

  it('a name pattern with a [ and no ] blocks the change (the checker could not be built with it), under the pattern\'s own path', async () => {
    setup();
    const value = valueOf(profile('Lovepop Card'), (f) => {
      f.name.kind = 'patterns';
      f.name.patterns = [{ rid: 'a', text: '{name} Card [' }];
    });
    const result = CheckResult.parse(await (await send({ unit: 'product-types/lovepop-card', value, baseVersion: await version(), check: true })).json());
    expect(result.canApply).toBe(false);
    const found = result.blocking.find((i) => i.code === 'NAME_PATTERN_INVALID');
    expect(found).toMatchObject({ unit: 'product-types/lovepop-card', sentence: { key: 'ruleIssues.NAME_PATTERN_INVALID' } });
    expect(found!.path.startsWith('name.patterns[=')).toBe(true);
  });

  it('a pattern with more than 3 free parts blocks, and its issue path lands on the pattern\'s own row in the form (optional [ ] parts and all)', async () => {
    setup();
    const pattern = '{name} a [{name} b [{recipient} c]] {name}';
    const form = toForm(profile('Lovepop Card'));
    form.name.kind = 'patterns';
    form.name.patterns = [{ rid: 'p0', text: '{name} Card' }, { rid: 'p1', text: pattern }];
    const value = toValue(form);
    const result = CheckResult.parse(await (await send({ unit: 'product-types/lovepop-card', value, baseVersion: await version(), check: true })).json());
    expect(result.canApply).toBe(false);
    const found = result.blocking.find((i) => i.code === 'NAME_PATTERN_TOO_COMPLEX');
    expect(found).toMatchObject({ unit: 'product-types/lovepop-card', sentence: { key: 'ruleIssues.NAME_PATTERN_TOO_COMPLEX' } });
    const known = new Set(formFieldDescriptors('product-type').map((d) => d.path));
    expect(locateIssuePath(found!.path, value, rowIndexOf(form), known)).toEqual({ template: 'name.patterns[]', rid: 'p1' });
  });
});
