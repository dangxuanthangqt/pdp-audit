// Parsed units → a COPY of the rules model (the base is never changed), for prepareRuleChange. The file's `scope` says
// what an absent unit means (rule-file-format.ts): `full` = the file is all the rules, a product type it does not
// hold is removed; `partial` = only the listed units change. A value of `null` removes a product type (an edit or an
// undo). Product types are matched by unit key (`product-types/<slug>`), so a value whose configuration has another
// slug replaces the unit it is given for (a rename on screen). Product types come back in slug order.
//
// Shallow copy: the result's lists and shared object are new, but every unit value it did not replace IS the base's
// own object. Never mutate the candidate (or the base): copy a unit (structuredClone) before changing it.

import { productTypeUnitKey } from '../rule-issue';
import { compareSlugs, productTypeSlug } from '../standard/product-type-slug';
import type { ProductType } from '../standard/schemas-product-type';
import { isSharedUnitName, type SharedParams, type SharedUnitName } from '../standard/schemas-shared';
import type { StandardRuleData } from '../standard/standard-rule-data';
import type { RuleFileScope } from '../rule-file/rule-file-format';

/** One parsed unit: `shared/<name>` with that unit's value, or `product-types/<slug>` with a product type or null. */
export interface MergeUnit {
  readonly unit: string;
  readonly value: ProductType | SharedParams[SharedUnitName] | null;
}

const SHARED = 'shared/';
const keyOf = (p: ProductType): string => productTypeUnitKey(productTypeSlug(p.configuration));

/**
 * `unreadable`: unit keys the file names but whose entry could not be read (an issue already reports each); a `full`
 * merge keeps their current value instead of removing them, so the difference shows only what the file really says.
 */
export function mergeRuleUnits(
  base: StandardRuleData,
  units: readonly MergeUnit[],
  scope: RuleFileScope,
  unreadable: ReadonlySet<string> = new Set(),
): StandardRuleData {
  const productTypes = scope === 'full' ? base.productTypes.filter((p) => unreadable.has(keyOf(p))) : [...base.productTypes];
  const shared: Record<string, unknown> = { ...base.shared };
  for (const { unit, value } of units) {
    if (unit.startsWith(SHARED)) {
      const name = unit.slice(SHARED.length);
      if (!isSharedUnitName(name) || value === null) throw new TypeError(`mergeRuleUnits: ${unit} cannot be set to this value`);
      shared[name] = value;
      continue;
    }
    const at = productTypes.findIndex((p) => keyOf(p) === unit);
    if (value === null) {
      if (at >= 0) productTypes.splice(at, 1);
    } else if (at >= 0) productTypes[at] = value as ProductType;
    else productTypes.push(value as ProductType);
  }
  productTypes.sort((a, b) => compareSlugs(productTypeSlug(a.configuration), productTypeSlug(b.configuration)));
  return { productTypes, shared: shared as SharedParams };
}
