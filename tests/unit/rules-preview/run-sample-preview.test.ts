// The live preview of a profile on a real database: the REAL checkers run on a few products of the profile's configuration
// under the rules as they are and under the rules with the typed value, built from the WHOLE catalog (peer groups, name
// index), so a sample row says exactly what the full check run will say once the change is applied. It writes nothing.
import { describe, expect, it } from 'vitest';
import { buildCheckers } from '@/lib/checks/context';
import { runChecks } from '@/lib/checks/runner';
import type { DbHandle } from '@/lib/db/client';
import { applyRuleDraft } from '@/lib/rules/edit/apply-rule-draft';
import { createRuleDraft } from '@/lib/rules/edit/create-rule-draft';
import { checkRulesOf, computeDraftImpact } from '@/lib/rules/edit/draft-impact';
import { prepareRuleChange, type RuleChange } from '@/lib/rules/edit/prepare-rule-change';
import { loadRulesBase } from '@/lib/rules/edit/read-rules-base';
import { runSamplePreview, type PreviewRow } from '@/lib/rules/preview/run-sample-preview';
import { samplePreviewProducts } from '@/lib/rules/preview/sample-preview-products';
import { checkCollection } from '@/lib/scan/check-collection';
import { readCatalogInput } from '@/lib/scan/catalog-input';
import { productRow } from '@/lib/scan/product-store';
import { markDone } from '@/lib/signoff/done';
import { useTempDb } from '../db/helpers/temp-db';
import { CARD, cardEdit, deps } from '../rules-edit/rule-drafts-fixtures';
import { cardAt14, impactDb } from '../rules-edit/impact-fixtures';
import { entryOf, realFileJson } from '../rules-edit/rules-edit-fixtures';

type UnitChange = Extract<RuleChange, { kind: 'unit' }>;
const PLUSHPOP = 'product-types/plushpop-card';
const version = (h: DbHandle) => loadRulesBase(h, deps).version;
const preview = (h: DbHandle, change: UnitChange, sampleSize?: number) =>
  runSamplePreview(h, { unit: change.unit, value: change.value, baseVersion: version(h) }, { deps, sampleSize });
const rowsOf = (out: ReturnType<typeof runSamplePreview>): readonly PreviewRow[] => {
  if (out.kind !== 'rows') throw new Error(`expected rows, got ${out.kind}`);
  return out.rows;
};
const stored = (h: DbHandle) =>
  new Map((h.sqlite.prepare('select handle, check_item, status, reason from check_results').all() as { handle: string; check_item: string; status: string; reason: string }[])
    .map((r) => [`${r.handle}/${r.check_item}`, { status: r.status, reason: r.reason }]));
/** Plushpop Card priced by its peers (the most common price of the same configuration on the site). */
const plushpopPeerMode = (): UnitChange => {
  const entry = entryOf(realFileJson(), PLUSHPOP);
  return { kind: 'unit', unit: PLUSHPOP, value: { ...entry.value, price: { method: 'peer_mode' } } };
};

describe('runSamplePreview', () => {
  const temp = useTempDb();

  it('the Lovepop Card at 14 instead of 13: the card sold at 13 moves (odoo_msrp PASS→FAIL, price PASS→MANUAL), nothing else', async () => {
    const h = await impactDb(temp);
    const out = preview(h, cardAt14() as UnitChange);
    expect(out).toMatchObject({ kind: 'rows', sampled: 1, total: 1, done: [] });
    const rows = rowsOf(out);
    expect(rows).toHaveLength(17);
    expect(rows.every((r) => r.handle === 'tree' && r.title === 'Tree Pop-Up Card')).toBe(true);
    const moved = rows.filter((r) => r.before.status !== r.after.status).map((r) => [r.item, r.before.status, r.after.status]);
    expect(moved).toEqual([['price', 'PASS', 'MANUAL'], ['odoo_msrp', 'PASS', 'FAIL']]);
  });

  it('the value as it is: every row stays as it was, and "before" is what the last check stored', async () => {
    const h = await impactDb(temp);
    const rows = rowsOf(preview(h, cardEdit('card') as UnitChange));
    const last = stored(h);
    expect(rows.every((r) => r.before.status === r.after.status && r.before.reason === r.after.reason)).toBe(true);
    for (const r of rows) expect(r.before, `${r.handle}/${r.item}`).toEqual(last.get(`${r.handle}/${r.item}`));
  });

  it('a sample row equals the impact job before the change and the full check run after it, for the same product', async () => {
    const h = await impactDb(temp);
    const rows = rowsOf(preview(h, cardAt14() as UnitChange));
    const impact = await computeDraftImpact(h, cardAt14(), { deps });
    const fromImpact = impact.transitions.flatMap((t) => t.examples.map((e) => [e.handle, t.item, t.from, t.to])).sort();
    const fromPreview = rows.filter((r) => r.before.status !== r.after.status).map((r) => [r.handle, r.item, r.before.status, r.after.status]).sort();
    expect(fromPreview).toEqual(fromImpact);

    const made = createRuleDraft(h, { change: cardAt14(), kind: 'ui', actor: 'test' }, deps);
    applyRuleDraft(h, made.draftId!, 'preview parity', deps);
    const checkers = buildCheckers(readCatalogInput(h), checkRulesOf(loadRulesBase(h, deps).set.data));
    await checkCollection(h, 'xmas', undefined, { checkers });
    const after = stored(h);
    for (const r of rows) expect(r.after, `${r.handle}/${r.item}`).toEqual(after.get(`${r.handle}/${r.item}`));
  });

  it('peer mode compares with the WHOLE catalog, not with the sample: equal to runChecks on the full catalog', async () => {
    const h = await impactDb(temp);
    // Single cards (Odoo lp_unit_sku 1), so the four Plushpop Cards form one peer group: 19, 19, 19 and moose at 30.
    h.sqlite.prepare("update odoo_products set data = json_set(data, '$.unit_count', 1) where configuration = 'Plushpop Card'").run();
    const change = plushpopPeerMode();
    const rows = rowsOf(preview(h, change, 2));
    const candidate = prepareRuleChange(loadRulesBase(h, deps).set, change).candidate!;
    const products = samplePreviewProducts(h, ['Plushpop Card'], 2).products;
    expect(products.map((p) => p.handle)).toEqual(['fox', 'moose']);
    const full = runChecks(buildCheckers(readCatalogInput(h), checkRulesOf(candidate)), products);
    const expected = new Map([...full.price, ...full.name, ...full.desc].flatMap(([p, rs]) => rs.map((r) => [`${p.handle}/${r.check_item}`, { status: r.status, reason: r.reason }])));
    expect(rows).toHaveLength(expected.size);
    for (const r of rows) expect(r.after, `${r.handle}/${r.item}`).toEqual(expected.get(`${r.handle}/${r.item}`));
    // A peer index of the two sampled products alone (19 and 30) would have no single most common price.
    const price = (handle: string) => rows.find((r) => r.handle === handle && r.item === 'price')!.after;
    expect(price('fox')).toEqual({ status: 'PASS', reason: 'Matches peer mode (3 of 4 SKUs)' });
    expect(price('moose').status).toBe('FAIL');
  });

  it('a value that does not hold together gives its issues and no rows; an old base version is refused', async () => {
    const h = await impactDb(temp);
    const bad = runSamplePreview(h, { unit: CARD, value: { configuration: 'Lovepop Card' }, baseVersion: version(h) }, { deps });
    expect(bad.kind).toBe('issues');
    expect(bad.kind === 'issues' && bad.issues.length).toBeGreaterThan(0);
    const card = cardAt14() as UnitChange;
    expect(() => runSamplePreview(h, { unit: card.unit, value: card.value, baseVersion: version(h) + 1 }, { deps })).toThrow(expect.objectContaining({ code: 'RULES_VERSION_CONFLICT' }));
  });

  it('a configuration with no checked product: no rows, total 0', async () => {
    const h = await impactDb(temp);
    const entry = entryOf(realFileJson(), CARD);
    const value = { ...entry.value, configuration: 'Giant Card' };
    expect(runSamplePreview(h, { unit: 'product-types/giant-card', value, baseVersion: version(h) }, { deps })).toEqual({ kind: 'rows', rows: [], sampled: 0, total: 0, done: [] });
  });

  it('a Done product of the sample is named: the full check run does not re-check it by itself', async () => {
    const h = await impactDb(temp);
    markDone(h, productRow(h, 'tree')!, 'checked by hand');
    expect(preview(h, cardAt14() as UnitChange)).toMatchObject({ kind: 'rows', sampled: 1, done: ['tree'] });
  });

  it('it reads, never writes: results, rules, drafts and jobs stay as they were', async () => {
    const h = await impactDb(temp);
    const dump = () => ['check_results', 'rule_drafts', 'jobs', 'meta', 'rule_change_sets'].map((t) => JSON.stringify(h.sqlite.prepare(`select * from ${t} order by rowid`).all()));
    const before = dump();
    preview(h, cardAt14() as UnitChange);
    preview(h, plushpopPeerMode());
    expect(dump()).toEqual(before);
  });
});
