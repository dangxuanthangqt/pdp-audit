// validateUnitChange: what a future "Save" of one unit needs (phase 05). The candidate is parsed with the unit's
// schema, put in a copy of the model (added, replaced or removed), the whole set is validated, and only the issues of
// that unit or of a cross-unit check that names it come back.
import { describe, expect, it } from 'vitest';
import type { PackEntry } from '@/lib/rules/standard/schemas-product-type-price';
import { validateUnitChange } from '@/lib/rules/standard/validate-unit-change';
import { baseModel, issueLine, pt } from './validation-base-fixture';

const lines = (issues: readonly { severity: string }[]) => issues.filter((i) => i.severity !== 'info').map((i) => issueLine(i as never));
/** The base model where another unit already has a warning, to prove the filter. */
const modelWithOtherWarning = () => {
  const m = baseModel();
  pt(m.data, 'Wreaths').group = 'ungrouped';
  return m;
};

describe('validateUnitChange', () => {
  it('a product type whose packs overlap: only that product type\'s issues', () => {
    const m = modelWithOtherWarning();
    const candidate = structuredClone(pt(m.data, 'Light & Music Card Pack'));
    (candidate.price as { packs: PackEntry[] }).packs.push({ name: 'Again', subtype: 'light_up', size: 3, non_license: 1, license: 2 });
    expect(lines(validateUnitChange(m, 'product-types/light-and-music-card-pack', candidate, { sourceOfTruth: 'python-copies' }))).toEqual([
      'warning PACK_KEY_OVERLAP product-types/light-and-music-card-pack › price.packs[2]: never chosen: price.packs[1] (size 3, subtype light_up) comes first and matches the same products',
    ]);
  });

  it('a configuration renamed to another product type\'s: DUPLICATE_CONFIGURATION naming the other one', () => {
    const m = modelWithOtherWarning();
    const candidate = { ...structuredClone(pt(m.data, 'Little Blooms')), configuration: 'Lovepop Card' };
    const got = validateUnitChange(m, 'product-types/little-blooms', candidate).filter((i) => i.severity === 'error');
    expect(got.map(issueLine)).toEqual([
      'error DUPLICATE_CONFIGURATION product-types/lovepop-card › configuration: "Lovepop Card" is defined twice',
    ]);
  });

  it('a shared key still named by a catalog rule removed: CATALOG_PARAM_DANGLING on the rule, related to the unit', () => {
    const m = modelWithOtherWarning();
    const thresholds = { ...m.data.shared.thresholds };
    delete thresholds.wreath_new_min;
    expect(lines(validateUnitChange(m, 'shared/thresholds', thresholds))).toEqual([
      'warning CATALOG_PARAM_DANGLING catalog/PRICE-REF-WREATH-AGE › params[1]: shared/thresholds has no value for wreath_new_min [related: shared/thresholds]',
    ]);
  });

  it('a candidate the unit schema refuses: the schema issues at the field, nothing else validated', () => {
    const m = modelWithOtherWarning();
    const candidate = { ...structuredClone(pt(m.data, 'Lovepop Card')), price: { method: 'fixed', prices: { non_license: 'thirteen' } } };
    expect(validateUnitChange(m, 'product-types/lovepop-card', candidate).map(issueLine)).toEqual([
      'error UNIT_SCHEMA_INVALID product-types/lovepop-card › price.prices.non_license: expected a price: a number, { old, new }, "not-sold" or "unknown"',
    ]);
    expect(validateUnitChange(m, 'shared/seasons', { occasions: 'Christmas' }).map(issueLine)).toEqual([
      'error UNIT_SCHEMA_INVALID shared/seasons › occasions: Invalid input: expected array, received string',
    ]);
  });

  it('a new product type is added; a removed one is validated without it', () => {
    const m = modelWithOtherWarning();
    const added = { configuration: 'Gift Wrap', group: 'card', audited: true, name: { patterns: ['{name} Pop-Up Card'] } };
    expect(lines(validateUnitChange(m, 'product-types/gift-wrap', added))).toEqual([
      'warning NO_PRICE_RULE product-types/gift-wrap › price: audited, but no price rule: its products get NO_REFERENCE',
      'warning NAME_PATTERN_OVERLAP product-types/lovepop-card › name.patterns[={name} Pop-Up Card]: title pattern "{name} Pop-Up Card" is also used by product-types/gift-wrap [related: product-types/gift-wrap]',
    ]);
    expect(lines(validateUnitChange(m, 'product-types/unassigned', null, { sourceOfTruth: 'python-copies' }))).toEqual([
      'warning SKIP_LIST_MISMATCH rules › Unassigned: "Unassigned" is in SKIP_CONFIGURATIONS (lib/domain/skip-configurations.ts) but has no product type: add it, not audited',
    ]);
  });

  it('the other unit of a cross-unit issue sees it too (related)', () => {
    const m = modelWithOtherWarning();
    pt(m.data, 'Wreaths').name = { patterns: ['{name} Pop-Up Card'] };
    const lovepop = structuredClone(pt(m.data, 'Lovepop Card'));
    // Reported on the later product type (wreaths), found from lovepop-card through `related`; the other warning of
    // wreaths (no display group) does not name lovepop-card and stays out.
    expect(lines(validateUnitChange(m, 'product-types/lovepop-card', lovepop))).toEqual([
      'warning NAME_PATTERN_OVERLAP product-types/wreaths › name.patterns[={name} Pop-Up Card]: title pattern "{name} Pop-Up Card" is also used by product-types/lovepop-card [related: product-types/lovepop-card]',
    ]);
  });

  it('a title pattern shared with a pattern set: the naming unit sees the overlap too', () => {
    const m = modelWithOtherWarning();
    pt(m.data, 'Wreaths').name = { patterns: ['{name} Bundle'] };
    expect(lines(validateUnitChange(m, 'shared/naming', structuredClone(m.data.shared.naming)))).toEqual([
      'warning NAME_PATTERN_OVERLAP product-types/wreaths › name.patterns[={name} Bundle]: title pattern "{name} Bundle" is also used by product-types/bouquet-and-card-bundle [related: product-types/bouquet-and-card-bundle, shared/naming]',
    ]);
  });

  it('refuses to remove a shared unit, and a unit key it does not know', () => {
    const m = baseModel();
    expect(validateUnitChange(m, 'shared/seasons', null).map(issueLine)).toEqual(['error UNIT_SCHEMA_INVALID shared/seasons: a shared unit cannot be removed']);
    expect(validateUnitChange(m, 'shared/weather', {}).map(issueLine)).toEqual([
      'error UNIT_SCHEMA_INVALID shared/weather: unknown shared unit; expected one of thresholds, title-keywords, naming, spelling, recipients, odoo-columns, seasons, collection-children',
    ]);
    expect(validateUnitChange(m, 'catalog/NAME-N1', {}).map(issueLine)).toEqual([
      'error UNIT_SCHEMA_INVALID catalog/NAME-N1: only product-types/<slug> and shared/<name> units can be changed',
    ]);
  });

  it('never changes the model it is given', () => {
    const m = baseModel();
    const before = structuredClone(m);
    validateUnitChange(m, 'product-types/wreaths', null);
    validateUnitChange(m, 'shared/thresholds', {});
    expect(m).toEqual(before);
  });
});
