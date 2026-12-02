// Merging read units into a COPY of the model (plan 261202-0025 phase 01): a `full` file replaces the rules (a product
// type absent from it is removed), a `partial` one changes only the units it lists; `null` removes a product type.
// The base model is never changed; product types come back in slug order.
import { describe, expect, it } from 'vitest';
import { mergeRuleUnits } from '@/lib/rules/edit/merge-rule-file';
import { productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';
import { realModel } from './rules-edit-fixtures';

const slugs = (types: readonly ProductType[]) => types.map((p) => productTypeSlug(p.configuration));
const NEW_TYPE: ProductType = { configuration: 'Aaa Test Card', group: 'card', audited: false };

describe('mergeRuleUnits', () => {
  it('partial: replaces the listed unit, keeps every other one', () => {
    const base = realModel();
    const card = { ...base.productTypes.find((p) => p.configuration === 'Lovepop Card')!, group: 'floral' as const };
    const merged = mergeRuleUnits(base, [{ unit: 'product-types/lovepop-card', value: card }], 'partial');
    expect(merged.productTypes).toHaveLength(72);
    expect(merged.productTypes.find((p) => p.configuration === 'Lovepop Card')!.group).toBe('floral');
    expect(base.productTypes.find((p) => p.configuration === 'Lovepop Card')!.group).toBe('card'); // base untouched
    expect(merged.shared).toStrictEqual(base.shared);
  });

  it('partial: a new product type is added in slug order; a shared unit is replaced', () => {
    const base = realModel();
    const thresholds = { ...base.shared.thresholds, old_sku_max: 4000 };
    const merged = mergeRuleUnits(base, [{ unit: 'product-types/aaa-test-card', value: NEW_TYPE }, { unit: 'shared/thresholds', value: thresholds }], 'partial');
    expect(slugs(merged.productTypes).slice(0, 2)).toEqual(['aaa-test-card', 'advent-calendar']);
    expect(merged.shared.thresholds.old_sku_max).toBe(4000);
    expect(base.shared.thresholds.old_sku_max).toBe(5000);
  });

  it('full: a product type absent from the file is removed', () => {
    const base = realModel();
    const kept = base.productTypes.filter((p) => p.configuration !== 'Wreaths');
    const units = [
      ...kept.map((p) => ({ unit: `product-types/${productTypeSlug(p.configuration)}`, value: p })),
      ...Object.entries(base.shared).map(([name, value]) => ({ unit: `shared/${name}`, value })),
    ];
    const merged = mergeRuleUnits(base, units, 'full');
    expect(merged.productTypes).toHaveLength(71);
    expect(slugs(merged.productTypes)).not.toContain('wreaths');
  });

  it('full: units the file names but could not read are kept, not removed', () => {
    const base = realModel();
    const merged = mergeRuleUnits(base, [], 'full', new Set(['product-types/wreaths']));
    expect(slugs(merged.productTypes)).toEqual(['wreaths']);
  });

  it('null removes a product type; a renamed one replaces the old key', () => {
    const base = realModel();
    expect(mergeRuleUnits(base, [{ unit: 'product-types/wreaths', value: null }], 'partial').productTypes).toHaveLength(71);
    const renamed = { ...base.productTypes.find((p) => p.configuration === 'Wreaths')!, configuration: 'Wreath' };
    const merged = mergeRuleUnits(base, [{ unit: 'product-types/wreaths', value: renamed }], 'partial');
    expect(slugs(merged.productTypes)).toContain('wreath');
    expect(slugs(merged.productTypes)).not.toContain('wreaths');
  });
});
