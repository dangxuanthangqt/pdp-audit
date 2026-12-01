// The database round trip of the imported model (equivalence gate, step 2): importer → applyRuleChangeSet into a
// migrated `:memory:` database → createDatabaseRuleSource gives back exactly the imported model, product types in slug
// order, key and list order included, with everything the importer adds on top of the Python values (groups, pattern
// sets, not-sold prices, decisions, notes).
import { describe, expect, it } from 'vitest';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { createDatabaseRuleSource } from '@/lib/rules/sources/database-rule-source';
import { compareSlugs, productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import { canonicalRuleDump as dump } from '../../helpers/canonical-rule-dump';
import { count, realModel, useRulesDb } from './rule-tables-test-db';

describe('imported model → database → database source', () => {
  const open = useRulesDb();

  it('reads back exactly the imported model: 72 product types + 8 shared units, one python-sync change set', () => {
    const h = open();
    const data = realModel();
    const res = applyRuleChangeSet(h, data, { actor: 'tester', source: 'python-sync', reason: 'Đồng bộ từ Python', sourceRef: 'sha' });
    expect(res.changes).toHaveLength(80);
    expect([count(h, 'rule_product_types'), count(h, 'rule_shared'), count(h, 'rule_change_sets')]).toEqual([72, 8, 1]);
    const back = createDatabaseRuleSource(h).load();
    expect(back.issues).toEqual([]);
    expect(back.data).toStrictEqual(data);
    expect(dump(back.data)).toEqual(dump(data));
  });

  it('the imported model is already in slug order and carries what the annotations add', () => {
    const data = realModel();
    const slugs = data.productTypes.map((p) => productTypeSlug(p.configuration));
    expect(slugs).toEqual([...slugs].sort(compareSlugs));
    const byName = (cfg: string) => data.productTypes.find((p) => p.configuration === cfg)!;
    expect(byName('Lovepop & Sentiment Card').name).toEqual({ pattern_set: 'sentiment' });
    expect(Object.keys(data.shared.naming.pattern_sets!)).toEqual(['sentiment', 'pack', 'bundle']);
    expect(byName('Flower Bud Bouquet').price).toMatchObject({ prices: { non_license: 'not-sold', license: 24 } });
    expect(byName('Wreaths & Sentiment Card').price).toMatchObject({ variants: { new: { license: 'not-sold' }, old: { license: 'not-sold' } } });
    expect(byName('Bouquet').price).toMatchObject({ prices: { non_license: 21, license: { old: 26, new: 24 } } });
    expect(byName('Adventure Boxes').notes?.[0]).toMatch(/Same prices as Advent Calendar/);
    expect(data.productTypes.filter((p) => p.group === 'ungrouped')).toEqual([]);
    expect(data.productTypes.filter((p) => p.group === 'not-audited').map((p) => p.configuration)).toHaveLength(6);
    expect(data.productTypes.every((p) => p.decision !== undefined)).toBe(true);
    expect(data.shared['odoo-columns'].notes).toHaveLength(7);
  });
});
