// The difference between two rule models, by unit (plan 261202-0025 phase 01): added, changed or removed, each with
// its changed leaves exactly as the history would store them (unitChanges / diffRuleValues, not a second diff).
import { describe, expect, it } from 'vitest';
import { diffRuleModels } from '@/lib/rules/edit/rule-change-diff';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';
import { realModel } from './rules-edit-fixtures';

const edit = (change: (m: StandardRuleData) => void): StandardRuleData => {
  const m = realModel();
  change(m);
  return m;
};
const card = (m: StandardRuleData) => m.productTypes.find((p) => p.configuration === 'Lovepop Card')!;

describe('diffRuleModels', () => {
  it('the same rules: no difference (product type order does not count)', () => {
    expect(diffRuleModels(realModel(), realModel())).toEqual([]);
    expect(diffRuleModels(realModel(), edit((m) => m.productTypes.reverse()))).toEqual([]);
  });

  it('a changed leaf: one changed unit with that leaf', () => {
    const after = edit((m) => {
      const price = card(m).price;
      if (price?.method === 'fixed') price.prices.non_license = 14;
    });
    expect(diffRuleModels(realModel(), after)).toEqual([
      { unit: 'product-types/lovepop-card', kind: 'product-type', change: 'changed', leaves: [{ path: 'price.prices.non_license', old: 13, new: 14 }] },
    ]);
  });

  it('added and removed product types: the whole unit, in unit order (product types by slug, then shared)', () => {
    const after = edit((m) => {
      m.productTypes = m.productTypes.filter((p) => p.configuration !== 'Wreaths');
      m.productTypes.push({ configuration: 'Aaa Test Card', group: 'card', audited: false });
      m.shared.thresholds.old_sku_max = 4000;
    });
    const diff = diffRuleModels(realModel(), after);
    expect(diff.map((d) => [d.unit, d.change])).toEqual([
      ['product-types/aaa-test-card', 'added'],
      ['product-types/wreaths', 'removed'],
      ['shared/thresholds', 'changed'],
    ]);
    expect(diff[0]!.leaves).toEqual([{ path: '', old: undefined, new: { configuration: 'Aaa Test Card', group: 'card', audited: false } }]);
    expect(diff[1]!.leaves[0]).toMatchObject({ path: '', new: undefined });
  });

  it('a keyed list in another order is one change of the whole list', () => {
    const after = edit((m) => {
      m.shared.seasons.occasions.reverse();
    });
    const [only, ...rest] = diffRuleModels(realModel(), after);
    expect(rest).toEqual([]);
    expect(only!.leaves.map((l) => l.path)).toEqual(['occasions']);
  });

  it('an added list element keeps its position (for an exact replay)', () => {
    const after = edit((m) => {
      m.shared.naming.trademarks!.splice(1, 0, { word: 'Zzz', form: 'Zzz®' });
    });
    expect(diffRuleModels(realModel(), after)[0]!.leaves).toEqual([{ path: 'trademarks[word=Zzz]', old: undefined, new: { word: 'Zzz', form: 'Zzz®' }, newPosition: 1 }]);
  });
});
