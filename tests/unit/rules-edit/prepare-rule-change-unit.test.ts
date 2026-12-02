// prepareRuleChange for an edit on screen (plan 261202-0025 phase 01): one unit (`unit`; null removes a product type)
// or several at once (`units`: an undo, a product type created from a new Odoo value). The same pipeline as a file:
// parse with the unit schema, merge into a copy, check the whole set (app severities), diff. One unit reports only the
// issues that concern it (validateUnitChange), including a cross-unit issue it causes on another unit.
import { describe, expect, it } from 'vitest';
import { prepareRuleChange } from '@/lib/rules/edit/prepare-rule-change';
import type { RuleIssue } from '@/lib/rules/rule-issue';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';
import { realModel, realRuleSet } from './rules-edit-fixtures';

const lines = (issues: readonly RuleIssue[]) => issues.map((i) => `${i.code} ${i.unit}${i.path ? ` › ${i.path}` : ''}`);
const typeOf = (configuration: string): ProductType => structuredClone(realModel().productTypes.find((p) => p.configuration === configuration)!);
const unit = (key: string, value: unknown) => prepareRuleChange(realRuleSet(), { kind: 'unit', unit: key, value });

describe('prepareRuleChange: one unit', () => {
  it('a price changed: one changed leaf, nothing blocks, no issue of another unit', () => {
    const card = typeOf('Lovepop Card');
    if (card.price?.method === 'fixed') card.price.prices.license = 16;
    const res = unit('product-types/lovepop-card', card);
    expect([lines(res.blocking), lines(res.warnings), res.canApply]).toEqual([[], [], true]);
    expect(res.diff).toEqual([{ unit: 'product-types/lovepop-card', kind: 'product-type', change: 'changed', leaves: [{ path: 'price.prices.license', old: 15, new: 16 }] }]);
    expect(res.file).toBeUndefined();
  });

  it('null removes a product type; a new key adds one', () => {
    expect(unit('product-types/wreaths', null).diff.map((d) => [d.unit, d.change])).toEqual([['product-types/wreaths', 'removed']]);
    const added = unit('product-types/aaa-test-card', { configuration: 'Aaa Test Card', group: 'not-audited', audited: false });
    expect(added.diff.map((d) => [d.unit, d.change])).toEqual([['product-types/aaa-test-card', 'added']]);
    expect(added.candidate!.productTypes).toHaveLength(73);
  });

  it('a value the schema refuses: blocking with the field and the Zod detail, no candidate', () => {
    const res = unit('product-types/lovepop-card', { ...typeOf('Lovepop Card'), group: 'cards' });
    expect(lines(res.blocking)).toEqual(['UNIT_SCHEMA_INVALID product-types/lovepop-card › group']);
    expect(res.blocking[0]!.detail).toMatchObject({ zodCode: 'invalid_value' });
    expect([res.candidate, res.diff, res.canApply]).toEqual([null, [], false]);
  });

  it('removing a shared key still named by a catalog rule: the issue on that rule comes back', () => {
    const thresholds = realModel().shared.thresholds;
    delete thresholds.min_paragraph_words;
    const res = unit('shared/thresholds', thresholds);
    expect(res.warnings).toContainEqual(expect.objectContaining({ code: 'CATALOG_PARAM_DANGLING', related: ['shared/thresholds'] }));
    expect(res.warnings.every((i) => i.unit.startsWith('catalog/') || i.unit === 'shared/thresholds')).toBe(true);
  });

  it('a configuration renamed to another product type’s: DUPLICATE_CONFIGURATION blocks', () => {
    const res = unit('product-types/lovepop-card', { ...typeOf('Lovepop Card'), configuration: 'Paperpop Card' });
    expect(res.blocking.map((i) => i.code)).toContain('DUPLICATE_CONFIGURATION');
    expect(res.canApply).toBe(false);
  });

  it('a shared unit cannot be removed; an unknown unit kind is refused', () => {
    expect(unit('shared/thresholds', null).blocking.map((i) => i.code)).toEqual(['UNIT_SCHEMA_INVALID']);
    expect(unit('catalog/PRICE-REF-FIXED', {}).canApply).toBe(false);
  });

  it('a __proto__ key in a map is refused, not dropped', () => {
    const naming = structuredClone(realModel().shared.naming) as Record<string, unknown>;
    naming.pattern_sets = JSON.parse('{"__proto__": {"patterns": ["x"]}}') as unknown;
    const res = unit('shared/naming', naming);
    expect(res.canApply).toBe(false);
    expect(lines(res.blocking)).toEqual(['UNIT_SCHEMA_INVALID shared/naming › pattern_sets.__proto__']);
  });
});

describe('prepareRuleChange: several units at once', () => {
  it('two units change together; the whole set is checked', () => {
    const card = typeOf('Lovepop Card');
    card.group = 'floral';
    const thresholds = { ...realModel().shared.thresholds, old_sku_max: 4000 };
    const res = prepareRuleChange(realRuleSet(), { kind: 'units', units: [{ unit: 'product-types/lovepop-card', value: card }, { unit: 'shared/thresholds', value: thresholds }] });
    expect(res.diff.map((d) => d.unit)).toEqual(['product-types/lovepop-card', 'shared/thresholds']);
    expect(res.canApply).toBe(true);
  });

  it('one bad unit blocks them all (all or nothing)', () => {
    const res = prepareRuleChange(realRuleSet(), {
      kind: 'units',
      units: [{ unit: 'product-types/lovepop-card', value: { ...typeOf('Lovepop Card'), group: 'floral' } }, { unit: 'shared/thresholds', value: { old_sku_max: 'many' } }],
    });
    expect(lines(res.blocking)).toEqual(['UNIT_SCHEMA_INVALID shared/thresholds › old_sku_max']);
    expect(res.canApply).toBe(false);
  });
});
