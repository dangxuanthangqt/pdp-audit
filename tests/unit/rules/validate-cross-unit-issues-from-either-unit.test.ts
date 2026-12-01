// Every cross-unit issue reaches every editable unit it involves (phase 05 review W2): validateUnitChange on either
// source unit, with that unit unchanged, returns it. The catalog is the repo's and is not edited through
// validateUnitChange, so for the catalog checks only the rules-data side is tried.
import { describe, expect, it } from 'vitest';
import type { CardBouquetBundle, PackEntry } from '@/lib/rules/standard/schemas-product-type-price';
import { productTypeUnitKey } from '@/lib/rules/rule-issue';
import { productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import { validateUnitChange } from '@/lib/rules/standard/validate-unit-change';
import { baseModel, pt, type EditableModel } from './validation-base-fixture';

/** The current value of a unit of the model (what a form would send back unchanged). */
function unitValue(m: EditableModel, unit: string): unknown {
  if (unit.startsWith('shared/')) return structuredClone(m.data.shared[unit.slice('shared/'.length) as keyof EditableModel['data']['shared']]);
  return structuredClone(m.data.productTypes.find((p) => productTypeUnitKey(productTypeSlug(p.configuration)) === unit));
}

const cases: [string, (m: EditableModel) => void, string[]][] = [
  ['UNKNOWN_PATTERN_SET', (m) => (pt(m.data, 'Wreaths').name = { pattern_set: 'gone' }), ['product-types/wreaths', 'shared/naming']],
  ['DUPLICATE_CONFIGURATION', (m) => m.data.productTypes.push({ ...pt(m.data, 'Wreaths') }), ['product-types/wreaths']],
  ['CARD_BOUQUET_DUPLICATE', (m) => {
    const bundles = (pt(m.data, 'Bouquet & Card Bundle').price as { card_bouquet_bundles: CardBouquetBundle[] }).card_bouquet_bundles;
    m.data.productTypes.push({ configuration: 'Card Bundle Two', group: 'pack-bundle', audited: true, price: { method: 'pack', card_bouquet_bundles: [structuredClone(bundles[0]!)] }, name: { pattern_set: 'bundle' } });
  }, ['product-types/card-bundle-two', 'product-types/bouquet-and-card-bundle']],
  ['NAME_PATTERN_OVERLAP', (m) => (pt(m.data, 'Wreaths').name = { patterns: ['{name} Pop-Up Card'] }), ['product-types/wreaths', 'product-types/lovepop-card']],
  ['NAME_PATTERN_OVERLAP', (m) => (pt(m.data, 'Wreaths').name = { patterns: ['{name} {n}-Pack'] }), ['product-types/wreaths', 'product-types/light-and-music-card-pack', 'shared/naming']],
  ['CATALOG_PARAM_DANGLING', (m) => delete m.data.shared.thresholds.wreath_new_min, ['shared/thresholds']],
  ['PRICE_METHOD_RULE', (m) => (m.catalog = m.catalog.filter((r) => r.id !== 'PRICE-REF-PEER-MODE')), ['product-types/little-blooms']],
  ['SKIP_LIST_MISMATCH', (m) => (pt(m.data, 'Unassigned').audited = true), ['product-types/unassigned']],
  ['PACK_KEY_OVERLAP', (m) => (pt(m.data, 'Lovepop Card Pack').price as { packs: PackEntry[] }).packs.push({ name: 'x', size: 3, non_license: 1, license: 1 }), ['product-types/lovepop-card-pack']],
];

describe('a cross-unit issue comes back from each unit it involves', () => {
  it.each(cases)('%s from %#', (code, edit, units) => {
    const m = baseModel();
    edit(m);
    for (const unit of units) {
      const codes = validateUnitChange(m, unit, unitValue(m, unit)).map((i) => i.code);
      expect([unit, codes]).toEqual([unit, expect.arrayContaining([code])]);
    }
  });
});
