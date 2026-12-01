// validateRuleSet on the clean validation model: one change per case, one issue per code (phase 05). Product types,
// prices and the checks across units here; the shared units in validate-shared-unit-rules.test.ts.
import { describe, expect, it } from 'vitest';
import { blockingIssuesBeforeWrite } from '@/lib/rules/import/validate-before-write';
import type { PackEntry } from '@/lib/rules/standard/schemas-product-type-price';
import { formatIssue } from '@/lib/rules/rule-issue';
import { validateRuleSet } from '@/lib/rules/standard/validate-standard-rules';
import { baseData, baseModel, issueLine, pt, shownLines, validateEdited, type EditableModel } from './validation-base-fixture';

type Edit = (m: EditableModel) => void;
const packsOf = (m: EditableModel, cfg: string): PackEntry[] => (pt(m.data, cfg).price as { packs: PackEntry[] }).packs;
const pack = (size: number, subtype?: string): PackEntry => ({ name: `Pack ${size}`, size, non_license: 10, license: 12, ...(subtype ? { subtype } : {}) });
const withoutRule = (m: EditableModel, id: string) => (m.catalog = m.catalog.filter((r) => r.id !== id));

describe('validateRuleSet: the clean model', () => {
  it('has no error and no warning (only info: nothing carries a decision)', () => {
    const issues = validateRuleSet(baseModel());
    expect(shownLines(issues)).toEqual([]);
    expect(new Set(issues.map((i) => i.code))).toEqual(new Set(['RULE_WITHOUT_DECISION']));
  });
});

describe('validateRuleSet: blocking issues', () => {
  it.each<[string, Edit, string[]]>([
    ['a configuration twice', (m) => m.data.productTypes.push({ ...pt(m.data, 'Wreaths') }), [
      'error DUPLICATE_CONFIGURATION product-types/wreaths › configuration: "Wreaths" is defined twice',
    ]],
    ['an unknown pattern set', (m) => (pt(m.data, 'Bouquet & Card Bundle').name = { pattern_set: 'bundles' }), [
      'error UNKNOWN_PATTERN_SET product-types/bouquet-and-card-bundle › name.pattern_set: no pattern set "bundles" in shared/naming [related: shared/naming]',
    ]],
    ['a list key twice', (m) => m.data.shared.naming.trademarks!.push({ word: 'Paperpop', form: 'Paperpop™' }), [
      'error DUPLICATE_LIST_KEY shared/naming › trademarks[1].word: "Paperpop" is listed twice',
    ]],
  ])('%s', (_name, edit, want) => expect(validateEdited(edit)).toEqual(want));

  it('a compiled shape the old schema refuses (pack size 0, built by hand), related to every unit of that old file', () => {
    const m = baseModel();
    packsOf(m, 'Lovepop Card Pack')[0]!.size = 0;
    const [issue, ...rest] = validateRuleSet(m).filter((i) => i.severity !== 'info');
    expect([issue && formatIssue(issue), rest]).toEqual(['compiled/bundlePrices › packs[2].size: Too small: expected number to be >0', []]);
    expect(issue).toMatchObject({ severity: 'error', code: 'COMPILED_SHAPE_INVALID' });
    expect([issue!.related!.length, issue!.related]).toEqual([m.data.productTypes.length, expect.arrayContaining(['product-types/lovepop-card-pack'])]);
  });
});

describe('validateRuleSet: warnings on product types and prices', () => {
  it.each<[string, Edit, string[]]>([
    ['audited without price or name rule', (m) => {
      delete pt(m.data, 'Wreaths').price;
      delete pt(m.data, 'Wreaths').name;
    }, [
      'warning NO_PRICE_RULE product-types/wreaths › price: audited, but no price rule: its products get NO_REFERENCE',
      'warning NO_NAME_RULE product-types/wreaths › name: audited, but no name rule: its titles get NO_REFERENCE',
    ]],
    ['no display group', (m) => (pt(m.data, 'Wreaths').group = 'ungrouped'), [
      'warning PROFILE_UNGROUPED product-types/wreaths › group: no display group yet (shown as ungrouped on the rules page)',
    ]],
    ['packs on a product type that is not priced by pack', (m) => ((pt(m.data, 'Little Blooms').price as { packs?: PackEntry[] }).packs = [pack(5)]), [
      'warning UNUSED_PACKS product-types/little-blooms › price.packs: price method peer_mode never reads packs: 1 pack is never used',
    ]],
    ['a pack with the size and subtype of an earlier one', (m) => packsOf(m, 'Light & Music Card Pack').push(pack(3, 'light_up')), [
      'warning PACK_KEY_OVERLAP product-types/light-and-music-card-pack › price.packs[2]: never chosen: price.packs[1] (size 3, subtype light_up) comes first and matches the same products',
    ]],
    ['a pack without subtype before one with a subtype', (m) => packsOf(m, 'Light & Music Card Pack').unshift(pack(3)), [
      'warning PACK_KEY_OVERLAP product-types/light-and-music-card-pack › price.packs[size=3,subtype=music_lights]: never chosen: price.packs[size=3] (size 3, no subtype) comes first and matches the same products',
      'warning PACK_KEY_OVERLAP product-types/light-and-music-card-pack › price.packs[size=3,subtype=light_up]: never chosen: price.packs[size=3] (size 3, no subtype) comes first and matches the same products',
    ]],
    ['a card + bouquet pair priced twice', (m) => {
      const b = pt(m.data, 'Bouquet & Card Bundle').price as { card_bouquet_bundles: object[] };
      b.card_bouquet_bundles.push({ name: 'Again', card: 'lovepop', bouquet: 'bouquet', non_license: 30, license: 35 });
    }, [
      'warning CARD_BOUQUET_DUPLICATE product-types/bouquet-and-card-bundle › price.card_bouquet_bundles[2]: card "lovepop" + bouquet "bouquet" is already priced at product-types/bouquet-and-card-bundle › price.card_bouquet_bundles[0]; the checks never use this entry',
    ]],
    ['overlapping packs on a product type priced by peer mode: only UNUSED_PACKS', (m) => ((pt(m.data, 'Little Blooms').price as { packs?: PackEntry[] }).packs = [pack(5), pack(5)]), [
      'warning UNUSED_PACKS product-types/little-blooms › price.packs: price method peer_mode never reads packs: 2 packs are never used',
    ]],
  ])('%s', (_name, edit, want) => expect(validateEdited(edit)).toEqual(want));

  it('a card + bouquet pair priced on two product types names the other one', () => {
    const got = validateEdited((m) => {
      const bundles = (pt(m.data, 'Bouquet & Card Bundle').price as { card_bouquet_bundles: object[] }).card_bouquet_bundles;
      m.data.productTypes.push({ configuration: 'Card Bundle Two', group: 'pack-bundle', audited: true, price: { method: 'pack', card_bouquet_bundles: [structuredClone(bundles[1]) as never] }, name: { pattern_set: 'bundle' } });
    });
    expect(got).toEqual([
      'warning CARD_BOUQUET_DUPLICATE product-types/card-bundle-two › price.card_bouquet_bundles[card=lovepop,bouquet=flower_buds]: card "lovepop" + bouquet "flower_buds" is already priced at product-types/bouquet-and-card-bundle › price.card_bouquet_bundles[card=lovepop,bouquet=flower_buds]; the checks never use this entry [related: product-types/bouquet-and-card-bundle]',
    ]);
  });
});

describe('validateRuleSet: warnings across units', () => {
  it.each<[string, Edit, string[]]>([
    ['not audited, not in SKIP_CONFIGURATIONS', (m) => m.data.productTypes.push({ configuration: 'Gift Wrap', group: 'not-audited', audited: false }), [
      'warning SKIP_LIST_MISMATCH product-types/gift-wrap › audited: not audited here, but "Gift Wrap" is not in SKIP_CONFIGURATIONS (lib/domain/skip-configurations.ts): the two lists must match',
    ]],
    ['in SKIP_CONFIGURATIONS without a product type', (m) => (m.data.productTypes = m.data.productTypes.filter((p) => p.configuration !== 'Unassigned')), [
      'warning SKIP_LIST_MISMATCH rules › Unassigned: "Unassigned" is in SKIP_CONFIGURATIONS (lib/domain/skip-configurations.ts) but has no product type: add it, not audited',
    ]],
    ['a title pattern of two product types', (m) => (pt(m.data, 'Wreaths').name = { patterns: ['{name} Pop-Up Card'] }), [
      'warning NAME_PATTERN_OVERLAP product-types/wreaths › name.patterns[={name} Pop-Up Card]: title pattern "{name} Pop-Up Card" is also used by product-types/lovepop-card [related: product-types/lovepop-card]',
    ]],
    ['an own pattern equal to a pattern of a set another product type uses', (m) => (pt(m.data, 'Wreaths').name = { patterns: ['{name} Bundle'] }), [
      'warning NAME_PATTERN_OVERLAP product-types/wreaths › name.patterns[={name} Bundle]: title pattern "{name} Bundle" is also used by product-types/bouquet-and-card-bundle [related: product-types/bouquet-and-card-bundle, shared/naming]',
    ]],
    ['a shared key a catalog rule names has no value', (m) => delete m.data.shared.thresholds.wreath_new_min, [
      'warning CATALOG_PARAM_DANGLING catalog/PRICE-REF-WREATH-AGE › params[1]: shared/thresholds has no value for wreath_new_min [related: shared/thresholds]',
    ]],
    ['a shared key no active rule reads', (m) => withoutRule(m, 'NAME-N4'), [
      'warning UNUSED_SHARED_PARAM shared/naming › capitalization_whitelist: no active catalog rule reads it (shared:naming.capitalization_whitelist)',
    ]],
    ['a price method without its PRICE-REF rule', (m) => withoutRule(m, 'PRICE-REF-PEER-MODE'), [
      'warning PRICE_METHOD_RULE catalog › applies_to.price_method: price method peer_mode (used by 1 product type) has no active PRICE-REF-* rule [related: product-types/little-blooms]',
    ]],
    ['a price method with two PRICE-REF rules', (m) => m.catalog.push({ ...m.catalog.find((r) => r.id === 'PRICE-REF-WREATH-AGE')!, id: 'PRICE-REF-WREATH-AGE-2' }), [
      'warning PRICE_METHOD_RULE catalog › applies_to.price_method: price method wreath_age (used by 1 product type) has 2 active PRICE-REF-* rules (PRICE-REF-WREATH-AGE, PRICE-REF-WREATH-AGE-2); expected one [related: catalog/PRICE-REF-WREATH-AGE, catalog/PRICE-REF-WREATH-AGE-2, product-types/wreaths]',
    ]],
  ])('%s', (_name, edit, want) => expect(validateEdited(edit)).toEqual(want));

  it('a shared pattern set is not an overlap, and other PRICE-* rules may share a method', () => {
    const m = baseModel();
    expect(m.catalog.filter((r) => r.applies_to && 'price_method' in r.applies_to && r.applies_to.price_method === 'fixed').length).toBeGreaterThan(1);
    expect(shownLines(validateRuleSet(m))).toEqual([]);
  });
});

describe('validate-before-write: only blocking issues refuse the write', () => {
  it('returns the blocking issues of the model, never a warning', () => {
    const data = baseData();
    pt(data, 'Wreaths').group = 'ungrouped';
    expect(blockingIssuesBeforeWrite(data)).toEqual([]);
    pt(data, 'Wreaths').name = { pattern_set: 'nope' };
    expect(blockingIssuesBeforeWrite(data).map(issueLine)).toEqual([
      'error UNKNOWN_PATTERN_SET product-types/wreaths › name.pattern_set: no pattern set "nope" in shared/naming [related: shared/naming]',
    ]);
  });
});
