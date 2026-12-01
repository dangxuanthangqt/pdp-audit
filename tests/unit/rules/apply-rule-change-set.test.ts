// applyRuleChangeSet: the model is written per unit, one change set per write with only the changed leaves, and
// `rules_version + 1` in the same transaction; reading back through the database source gives the model again.
import { describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { createDatabaseRuleSource } from '@/lib/rules/sources/database-rule-source';
import { compareSlugs, productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';
import { minimalModel } from './standard-minimal-fixture';
import { changeRows, count, realModel, rulesVersion, useRulesDb } from './rule-tables-test-db';

const SYNC = { actor: 'tester', source: 'python-sync', reason: 'Đồng bộ từ Python', sourceRef: 'sha-1', at: '2026-12-01T10:00:00' } as const;
const inSlugOrder = (d: StandardRuleData): StandardRuleData => ({
  productTypes: [...d.productTypes].sort((a, b) => compareSlugs(productTypeSlug(a.configuration), productTypeSlug(b.configuration))),
  shared: d.shared,
});
const readBack = (h: DbHandle) => createDatabaseRuleSource(h).load();
const typeOf = (d: StandardRuleData, cfg: string) => d.productTypes.find((p) => p.configuration === cfg)!;

describe('applyRuleChangeSet', () => {
  const open = useRulesDb();

  it.each([
    ['real rules (72 product types)', realModel],
    ['minimal fixture (null, absent, {old,new}, every cover_inside)', minimalModel],
  ])('round trip of the %s: model → database → model, order of lists and keys included', (_name, model) => {
    const h = open();
    const data = model();
    const res = applyRuleChangeSet(h, data, { ...SYNC, source: 'seed' });
    expect(res.changeSetId).toBe(1);
    expect(res.changes).toHaveLength(data.productTypes.length + 8); // one whole-unit entry per added unit
    expect(res.changes.every((c) => c.path === '' && c.old === undefined && c.newSchemaVersion === 1)).toBe(true);
    const back = readBack(h);
    expect(back.issues).toEqual([]);
    expect(back.version).toBe('1');
    expect(back.data).toStrictEqual(inSlugOrder(data));
    expect(JSON.stringify(back.data)).toBe(JSON.stringify(inSlugOrder(data)));
  });

  it('the same data again writes nothing: null, no history row, same rules_version', () => {
    const h = open();
    applyRuleChangeSet(h, realModel(), SYNC);
    const before = [count(h, 'rule_change_sets'), count(h, 'rule_changes'), rulesVersion(h)];
    expect(applyRuleChangeSet(h, realModel(), SYNC)).toEqual({ changeSetId: null, changes: [], rulesVersion: 1 });
    expect([count(h, 'rule_change_sets'), count(h, 'rule_changes'), rulesVersion(h)]).toEqual(before);
  });

  it('one changed price: one change at the leaf, old and new right, only that row rewritten, rules_version + 1', () => {
    const h = open();
    applyRuleChangeSet(h, realModel(), SYNC);
    const next = realModel();
    const card = typeOf(next, 'Lovepop Card');
    if (card.price?.method !== 'fixed') throw new Error('Lovepop Card is expected to have a fixed price');
    card.price.prices.non_license = 14;
    const res = applyRuleChangeSet(h, next, { ...SYNC, at: '2026-12-02T09:00:00' });
    expect(res.changeSetId).toBe(2);
    expect(changeRows(h, 2)).toEqual([
      {
        change_set_id: 2, unit: 'product-types/lovepop-card', path: 'price.prices.non_license', old_json: '13', new_json: '14',
        old_schema_version: 1, new_schema_version: 1, old_position: null, new_position: null,
      },
    ]);
    expect(rulesVersion(h)).toBe('2');
    const updated = h.sqlite.prepare('select slug from rule_product_types where updated_at = ?').all('2026-12-02T09:00:00');
    expect(updated).toEqual([{ slug: 'lovepop-card' }]);
    expect(h.sqlite.prepare('select actor, source, reason, source_ref from rule_change_sets where id = 2').get()).toEqual({
      actor: 'tester',
      source: 'python-sync',
      reason: 'Đồng bộ từ Python',
      source_ref: 'sha-1',
    });
  });

  it('two occasions swapped: exactly one change of the whole list, the row is written, rules_version + 1', () => {
    const h = open();
    applyRuleChangeSet(h, realModel(), SYNC);
    const next = realModel();
    const occ = next.shared.seasons.occasions;
    [occ[0], occ[1]] = [occ[1]!, occ[0]!];
    const res = applyRuleChangeSet(h, next, SYNC);
    expect(res.changes.map((c) => [c.unit, c.path])).toEqual([['shared/seasons', 'occasions']]);
    expect(readBack(h).data!.shared.seasons.occasions.slice(0, 2).map((o) => o.occasion)).toEqual(['Hanukkah', 'Thanksgiving']);
    expect(rulesVersion(h)).toBe('2');
  });

  it('a word added in the middle of a whitelist: one change keyed by the word', () => {
    const h = open();
    applyRuleChangeSet(h, realModel(), SYNC);
    const next = realModel();
    next.shared.spelling.brand_words!.splice(2, 0, 'Mooncake');
    const res = applyRuleChangeSet(h, next, SYNC);
    expect(res.changes).toEqual([
      {
        unit: 'shared/spelling', path: 'brand_words[=Mooncake]', old: undefined, new: 'Mooncake',
        oldSchemaVersion: null, newSchemaVersion: 1, oldPosition: null, newPosition: 2,
      },
    ]);
  });

  it('a pack inserted in the middle: one change keyed by its size, the later packs are not moved', () => {
    const h = open();
    applyRuleChangeSet(h, realModel(), SYNC);
    const next = realModel();
    const pack = typeOf(next, 'Lovepop Card Pack');
    if (pack.price?.method !== 'pack') throw new Error('Lovepop Card Pack is expected to have pack prices');
    const added = { name: 'Pop-Up Card 6-Pack', size: 6, non_license: 60, license: 'unknown' as const };
    pack.price.packs!.splice(3, 0, added);
    const res = applyRuleChangeSet(h, next, SYNC);
    expect(res.changes.map((c) => [c.unit, c.path, c.old, c.new, c.oldPosition, c.newPosition])).toEqual([
      ['product-types/lovepop-card-pack', 'price.packs[size=6]', undefined, added, null, 3],
    ]);
  });

  it('a product type removed: one whole-unit change, its row is gone', () => {
    const h = open();
    applyRuleChangeSet(h, realModel(), SYNC);
    const next = realModel();
    next.productTypes = next.productTypes.filter((p) => p.configuration !== 'Lovepop Card');
    const res = applyRuleChangeSet(h, next, SYNC);
    expect(res.changes.map((c) => [c.unit, c.path, c.new, c.oldSchemaVersion, c.newSchemaVersion, c.oldPosition, c.newPosition])).toEqual([
      ['product-types/lovepop-card', '', undefined, 1, null, null, null],
    ]);
    expect(changeRows(h, res.changeSetId!)[0]!.new_json).toBeNull();
    expect(h.sqlite.prepare("select 1 from rule_product_types where slug = 'lovepop-card'").get()).toBeUndefined();
  });

  it('a shared unit decision lives in decision_json; item decisions stay inside value_json', () => {
    const h = open();
    const next = realModel();
    next.shared.thresholds.decision = { decided_by: 'Vi', source: 'chat' };
    delete next.shared.spelling.decision; // the imported model gives every unit a decision: this test needs one without
    next.shared.spelling.brand_words![0] = { value: 'Lovepop', decision: { decided_by: 'Vi', source: 'chat' } };
    applyRuleChangeSet(h, next, SYNC);
    const row = (name: string) => h.sqlite.prepare('select value_json, decision_json from rule_shared where name = ?').get(name) as Record<string, string | null>;
    expect(row('thresholds')).toEqual({ value_json: '{"old_sku_max":5000,"wreath_new_min":5000,"min_paragraph_words":12}', decision_json: '{"decided_by":"Vi","source":"chat"}' });
    expect(row('spelling').decision_json).toBeNull();
    expect(row('spelling').value_json).toContain('{"value":"Lovepop","decision":{"decided_by":"Vi","source":"chat"}}');
    expect(readBack(h).data!.shared.thresholds.decision).toEqual({ decided_by: 'Vi', source: 'chat' });
  });
});
