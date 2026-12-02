// A catalog `params` entry as the field of the edit form that holds it. The form's field templates are the schema's own paths
// (`data-field` on each field, issue-field-map.ts), so no second code system: a profile section is a template of its own
// (`price`, `name`, `description`) and a key of a shared group is the template of that key (`old_sku_max`).

import type { SharedUnitName } from '../standard/schemas-shared';
import { parseCatalogParam } from '../catalog/catalog-params';

export type ParamField = { readonly kind: 'profile'; readonly field: string } | { readonly kind: 'shared'; readonly unit: SharedUnitName; readonly field: string };

/** The field of a param (`profile:price` → `price`, `shared:thresholds.old_sku_max` → `old_sku_max` of `thresholds`), or null when the param is not valid. */
export function ruleParamField(param: string): ParamField | null {
  const parsed = parseCatalogParam(param);
  if ('error' in parsed) return null;
  return parsed.kind === 'profile' ? { kind: 'profile', field: parsed.section } : { kind: 'shared', unit: parsed.unit, field: parsed.key };
}
