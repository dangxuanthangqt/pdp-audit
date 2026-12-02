// The shared settings form talks to the draft routes with one unit (`shared/<name>`) at a time. This runs the real routes (real
// database in a temp folder, real worker for the impact) with what the FORM sends (its own toValue) and parses what comes back
// with the schemas the screen uses, so the facts the form is built on are the facts of the server: a check of the unchanged form
// is "nothing changed" for all 8 units; a whole group cannot be removed; removing a required Odoo column blocks; deleting a
// pattern set that profiles use blocks, in the profiles; deleting a key a catalog rule reads only warns, in the catalog rule;
// the issue paths of the server land on the row of the form that holds the value, also inside a row of another list.
import { describe, expect, it } from 'vitest';
import { POST as applyPost } from '@/app/api/rules/drafts/[id]/apply/route';
import { GET as draftGet } from '@/app/api/rules/drafts/[id]/route';
import { POST as draftsPost } from '@/app/api/rules/drafts/route';
import { GET as rulesGet } from '@/app/api/rules/route';
import { locateIssuePath } from '@/components/features/rules-edit/profile/issue-field-map';
import { ApplyResult, CheckResult, DraftState, type IssueView } from '@/components/features/rules-edit/review/draft-api-types';
import { SHARED_MODELS } from '@/components/features/rules-edit/shared-units/shared-form-model';
import { getDbHandle } from '@/lib/db/client';
import { formFieldDescriptors } from '@/lib/rules/edit/form-field-descriptors';
import { readRulesSeed } from '@/lib/rules/import/rules-seed';
import { SHARED_UNIT_NAMES, type SharedParams, type SharedUnitName } from '@/lib/rules/standard/schemas-shared';
import { createWorker } from '@/worker/index';
import { makeRulesImpactJob } from '@/worker/jobs/rules-impact';
import { BASE, ctx, json, setup } from '../rules-edit/rules-drafts-api-fixtures';

const read = readRulesSeed();
if ('issues' in read) throw new Error('seed unreadable');
const seed = read.data.shared as SharedParams;

type Loose = { toForm: (v: never) => any; toValue: (f: never) => Record<string, unknown>; rows: (f: never) => never }; // eslint-disable-line @typescript-eslint/no-explicit-any
const model = (name: SharedUnitName) => SHARED_MODELS[name] as unknown as Loose;
const version = async () => Number(((await (await rulesGet(new Request(`${BASE}/api/rules`), ctx())).json()) as { rules: { version: string } }).rules.version);
const runWorker = () => createWorker({ handle: getDbHandle(), handlers: { 'rules-impact': makeRulesImpactJob() }, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }).tick();
const drafts = () => (getDbHandle().sqlite.prepare('select count(*) as n from rule_drafts').get() as { n: number }).n;
/** What the form sends for this unit after `change` (the form made from the real unit). */
function sentBy(name: SharedUnitName, change: (form: any) => void = () => undefined) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const form = model(name).toForm(structuredClone(seed[name]) as never);
  change(form);
  return { form, value: model(name).toValue(form as never) };
}
const check = async (name: SharedUnitName, value: unknown, baseVersion?: number) =>
  draftsPost(json('/api/rules/drafts', { unit: `shared/${name}`, value, baseVersion: baseVersion ?? (await version()), check: true }), ctx());
const known = (name: SharedUnitName) => new Set(formFieldDescriptors(name).map((d) => d.path));
const where = (issue: IssueView, name: SharedUnitName, sent: { form: unknown; value: unknown }) => locateIssuePath(issue.path, sent.value, model(name).rows(sent.form as never) as never, known(name));

describe('the shared settings form against the real draft routes', () => {
  it.each(SHARED_UNIT_NAMES)('%s: the unchanged form is "nothing changed", nothing is stored, and nothing blocks', async (name) => {
    setup();
    const result = CheckResult.parse(await (await check(name, sentBy(name).value)).json());
    expect(result).toMatchObject({ draftId: null, canApply: true, nothingChanged: true, diff: [], blocking: [] });
    expect(drafts()).toBe(0);
  });

  it('a whole group cannot be removed: a null value is refused as a unit that is not valid', async () => {
    setup();
    const result = CheckResult.parse(await (await check('thresholds', null)).json());
    expect(result.canApply).toBe(false);
    expect(result.blocking.map((i) => [i.code, i.unit])).toEqual([['UNIT_SCHEMA_INVALID', 'shared/thresholds']]);
  });

  it('an edit: a draft with one changed leaf, its impact worked out by the worker, applied as the source "ui" with the reason', async () => {
    setup();
    const sent = sentBy('thresholds', (f) => (f.oldSkuMax = '5001'));
    const res = await draftsPost(json('/api/rules/drafts', { unit: 'shared/thresholds', value: sent.value, baseVersion: await version() }), ctx());
    const made = CheckResult.parse(await res.json());
    expect(res.status).toBe(201);
    expect(made.diff.map((d) => [d.unit, d.change, d.leaves.map((l) => [l.path, l.old, l.new])])).toEqual([['shared/thresholds', 'changed', [['old_sku_max', 5000, 5001]]]]);
    const id = made.draftId!;
    expect(await runWorker()).toBe(true);
    const state = DraftState.parse(await (await draftGet(new Request(`${BASE}/api/rules/drafts/${id}`), ctx({ id: String(id) }))).json());
    expect(state.impact.status).toBe('done');
    const applied = ApplyResult.parse(await (await applyPost(json(`/api/rules/drafts/${id}/apply`, { reason: 'ngưỡng' }), ctx({ id: String(id) }))).json());
    expect(getDbHandle().sqlite.prepare('select source, reason from rule_change_sets where id = ?').get(applied.changeSetId)).toEqual({ source: 'ui', reason: 'ngưỡng' });
  });

  it('a version that moved is 409 RULES_VERSION_CONFLICT even for a check', async () => {
    setup();
    const res = await check('thresholds', sentBy('thresholds').value, (await version()) + 5);
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ code: 'RULES_VERSION_CONFLICT' });
  });

  it('a number typed as text is refused under its box', async () => {
    setup();
    const sent = sentBy('thresholds', (f) => (f.oldSkuMax = 'abc'));
    const result = CheckResult.parse(await (await check('thresholds', sent.value)).json());
    expect(result.canApply).toBe(false);
    const found = result.blocking.find((i) => i.path === 'old_sku_max');
    expect(found).toBeDefined();
    expect(where(found!, 'thresholds', sent)).toEqual({ template: 'old_sku_max', rid: null });
  });

  it('a required Odoo column left out (only possible through the API, the form has no Delete on it) blocks the whole change', async () => {
    setup();
    const sent = sentBy('odoo-columns', (f) => (f.columns = f.columns.filter((c: { field: string }) => c.field !== 'record_id')));
    const result = CheckResult.parse(await (await check('odoo-columns', sent.value)).json());
    expect(result.blocking.map((i) => i.code)).toEqual(['ODOO_COLUMN_REQUIRED_MISSING']);
  });

  it('two columns with one header BLOCK (today is past the cutover date): the error is at the later column\'s header box', async () => {
    setup();
    const sent = sentBy('odoo-columns', (f) => (f.columns.find((c: { field: string }) => c.field === 'tags').header = 'default_code'));
    const result = CheckResult.parse(await (await check('odoo-columns', sent.value)).json());
    const found = result.blocking.find((i) => i.code === 'ODOO_COLUMN_DUPLICATE_HEADER');
    expect(found?.severity).toBe('error');
    const at = where(found!, 'odoo-columns', sent);
    expect(at).toEqual({ template: 'columns[].header', rid: sent.form.columns.find((c: { field: string }) => c.field === 'tags').rid });
  });

  it('removing a pattern set that profiles use blocks, in the profiles (so the form shows them in the "other units" block, with a chip)', async () => {
    setup();
    const sent = sentBy('naming', (f) => (f.sets = f.sets.filter((s: { name: string }) => s.name !== 'pack')));
    const result = CheckResult.parse(await (await check('naming', sent.value)).json());
    expect(result.canApply).toBe(false);
    const blocking = result.blocking.filter((i) => i.code === 'UNKNOWN_PATTERN_SET');
    expect(blocking.length).toBeGreaterThanOrEqual(9);
    expect(blocking.every((i) => i.unit.startsWith('product-types/') && i.severity === 'error')).toBe(true);
  });

  it('removing a key a catalog rule reads only WARNS, in the catalog rule: the change can still be reviewed', async () => {
    setup();
    for (const [change, rule] of [[(f: any) => (f.minParagraphWords = ''), 'catalog/DESC-D1'], [(f: any) => (f.wreathNewMin = ''), 'catalog/PRICE-REF-WREATH-AGE']] as const) { // eslint-disable-line @typescript-eslint/no-explicit-any
      const result = CheckResult.parse(await (await check('thresholds', sentBy('thresholds', change).value)).json());
      expect(result.canApply).toBe(true);
      expect(result.blocking).toEqual([]);
      expect(result.warnings.map((i) => [i.code, i.unit])).toEqual([['CATALOG_PARAM_DANGLING', rule]]);
    }
  });

  it('a bubble twice under one parent (another case) blocks at the handle box of the later one; a date the calendar cannot read warns at the occasion\'s date box', async () => {
    setup();
    const dup = sentBy('collection-children', (f) => {
      const first = f.parents[0];
      first.children.push({ ...first.children[0], rid: 'n1', handle: first.children[0].handle.toUpperCase() });
    });
    const handle = CheckResult.parse(await (await check('collection-children', dup.value)).json()).blocking.find((i) => i.code === 'CHILDREN_DUPLICATE_HANDLE');
    expect(handle).toBeDefined();
    expect(where(handle!, 'collection-children', dup)).toEqual({ template: 'parents[].children[].handle', rid: 'n1' });
    const date = sentBy('seasons', (f) => (f.occasions[0].fixed = '13-01'));
    const warning = CheckResult.parse(await (await check('seasons', date.value)).json()).warnings.find((i) => i.code === 'SEASON_DATE_RULE_INVALID');
    expect(where(warning!, 'seasons', date)).toEqual({ template: 'occasions[].fixed', rid: date.form.occasions[0].rid });
  });

  it('an issue inside a list that sits in a row lands in that row, and the same word in another row is not touched', async () => {
    setup();
    const sent = sentBy('seasons', (f) => {
      const row = f.occasions.find((o: { occasion: string }) => o.occasion === 'Hanukkah');
      row.keywords.rows.push({ rid: `${row.rid}.keywords.n9`, text: row.keywords.rows[0].text });
    });
    const result = CheckResult.parse(await (await check('seasons', sent.value)).json());
    const dup = result.warnings.find((i) => i.code === 'DUPLICATE_LIST_VALUE');
    expect(dup).toBeDefined();
    const row = sent.form.occasions.find((o: { occasion: string }) => o.occasion === 'Hanukkah');
    expect(where(dup!, 'seasons', sent)).toEqual({ template: 'occasions[].keywords[]', rid: `${row.rid}.keywords.n9` });
    const words = sentBy('recipients', (f) => (f.recipients[0].words.rows = [{ rid: `${f.recipients[0].rid}.0`, text: 'a' }, { rid: `${f.recipients[0].rid}.1`, text: 'a' }]));
    const twice = CheckResult.parse(await (await check('recipients', words.value)).json()).warnings.find((i) => i.code === 'DUPLICATE_LIST_VALUE');
    expect(where(twice!, 'recipients', words)).toEqual({ template: 'recipients[].words[]', rid: `${words.form.recipients[0].rid}.1` });
  });
});
