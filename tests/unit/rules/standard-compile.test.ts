import { describe, expect, it } from 'vitest';
import { deepFreeze } from '@/lib/rules/deep-freeze';
import type { RuleSet } from '@/lib/rules/load-all-rules';
import { compileStandardRules } from '@/lib/rules/standard/compile-standard-rules';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';
import { dump, loadLegacy, walk } from './legacy-rule-files-ordered-dump';
import { MINIMAL_EXPECTED_DIR, minimalModel } from './standard-minimal-fixture';

const KEYS = Object.keys(loadLegacy(MINIMAL_EXPECTED_DIR)) as (keyof RuleSet)[];

describe('compileStandardRules: the minimal model gives exactly the old files of expected-legacy/', () => {
  const compiled = compileStandardRules(minimalModel());
  const expected = loadLegacy(MINIMAL_EXPECTED_DIR);

  it.each(KEYS)('%s (same values, same key / entry order, null vs absent kept, Map for integer keys)', (key) => {
    expect(compiled[key]).toStrictEqual(expected[key]);
    expect(dump(compiled[key])).toEqual(dump(expected[key]));
  });

  it('returns deep-frozen values without any decision or undefined in them', () => {
    walk(compiled, (x) => {
      expect(Object.isFrozen(x)).toBe(true);
      if (!(x instanceof Map)) for (const [k, v] of Object.entries(x)) expect(v, k).not.toBeUndefined();
    });
    expect(JSON.stringify(dump(compiled))).not.toMatch(/decided_by|decision/);
    expect(() => (compiled.retailPrices.configurations['Paperpop Card Pack']!.by_pack_size as Map<number, unknown>).set(1, {})).toThrow(TypeError);
  });

  it('does not depend on the order of the product types and never changes its input', () => {
    const data = deepFreeze(minimalModel());
    const reversed = { ...data, productTypes: [...data.productTypes].reverse() };
    expect(dump(compileStandardRules(reversed))).toEqual(dump(compiled));
    const mine = minimalModel();
    compileStandardRules(mine);
    walk(mine, (x) => expect(Object.isFrozen(x)).toBe(false));
  });

  it('always writes the 4 Cover/Inside lists, empty as []', () => {
    const data = minimalModel();
    for (const p of data.productTypes) delete p.description;
    const d = compileStandardRules(data).descriptionRules;
    expect([d.cover_inside_exempt, d.cover_inside_old_exempt, d.front_required, d.cover_inside_extra]).toEqual([[], [], [], []]);
    const onlyAuto = minimalModel();
    onlyAuto.productTypes.find((p) => p.configuration === 'Plushpop Card')!.description = { cover_inside: 'auto' };
    expect(compileStandardRules(onlyAuto).descriptionRules.cover_inside_extra).toEqual([]);
  });

  it('keeps absent keys absent when nothing is configured', () => {
    const shared = { ...minimalModel().shared, thresholds: {}, 'title-keywords': {}, naming: {}, spelling: {}, recipients: {} };
    const data: StandardRuleData = {
      productTypes: [{ configuration: 'Gift Tag', group: 'card', audited: true, price: { method: 'peer_mode', fixed_by_pack_size: [] } }],
      shared: { ...shared, 'odoo-columns': { columns: [] }, seasons: { occasions: [] }, 'collection-children': { parents: [] } },
    };
    expect(dump(compileStandardRules(data))).toEqual(
      dump({
        retailPrices: { configurations: { 'Gift Tag': { method: 'mode' } } },
        bundlePrices: {},
        namingRules: { configurations: {} },
        recipientAliases: {},
        descriptionRules: { cover_inside_exempt: [], cover_inside_old_exempt: [], front_required: [], cover_inside_extra: [] },
        settings: {},
        odooColumns: {},
        seasons: { occasions: {} },
        collectionChildren: {},
      }),
    );
  });
});
