// One edit through `kind: 'unit'` (validateUnitChange picks the issues) and through `kind: 'units'` with that one unit
// (parse-changed-units.ts applies the same rule to the whole set) must report the same issues (review of phase 01,
// deviation 4): the two filters are separate code, this keeps them equal. Several units listed twice are refused.
import { describe, expect, it } from 'vitest';
import { prepareRuleChange } from '@/lib/rules/edit/prepare-rule-change';
import type { RuleIssue } from '@/lib/rules/rule-issue';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';
import { realModel, realRuleSet } from './rules-edit-fixtures';

const lines = (issues: readonly RuleIssue[]) => issues.map((i) => `${i.severity} ${i.code} ${i.unit} › ${i.path}: ${i.message}`).sort();
const typeOf = (configuration: string): ProductType => structuredClone(realModel().productTypes.find((p) => p.configuration === configuration)!);
const withoutParagraphWords = () => {
  const t = realModel().shared.thresholds;
  delete t.min_paragraph_words;
  return t;
};

const EDITS: [string, string, unknown][] = [
  ['a price changed', 'product-types/lovepop-card', { ...typeOf('Lovepop Card'), group: 'floral' }],
  ['a value the schema refuses', 'product-types/lovepop-card', { ...typeOf('Lovepop Card'), group: 'cards' }],
  ['a shared key a rule names removed', 'shared/thresholds', withoutParagraphWords()],
  ['renamed onto another configuration', 'product-types/lovepop-card', { ...typeOf('Lovepop Card'), configuration: 'Paperpop Card' }],
  ['an unknown pattern set', 'product-types/bouquet-pack', { ...typeOf('Bouquet Pack'), name: { pattern_set: 'nope' } }],
  ['a product type removed', 'product-types/wreaths', null],
  ['a shared unit removed', 'shared/thresholds', null],
];

describe('kind unit vs kind units', () => {
  for (const [name, unit, value] of EDITS) {
    it(`${name}: same blocking issues and warnings`, () => {
      const one = prepareRuleChange(realRuleSet(), { kind: 'unit', unit, value });
      const many = prepareRuleChange(realRuleSet(), { kind: 'units', units: [{ unit, value }] });
      expect(lines(many.blocking)).toEqual(lines(one.blocking));
      expect(lines(many.warnings)).toEqual(lines(one.warnings));
      expect(many.canApply).toBe(one.canApply);
    });
  }

  it('one unit twice in one change is refused (as a file listing a unit twice is)', () => {
    const card = typeOf('Lovepop Card');
    const res = prepareRuleChange(realRuleSet(), { kind: 'units', units: [{ unit: 'product-types/lovepop-card', value: card }, { unit: 'product-types/lovepop-card', value: { ...card, group: 'floral' } }] });
    expect(res.canApply).toBe(false);
    expect(res.blocking.map((i) => [i.unit, i.message])).toEqual([['product-types/lovepop-card', 'listed twice in the change']]);
  });
});
