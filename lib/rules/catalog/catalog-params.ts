// The `params` of a catalog rule: what the rule reads. Two kinds (phase 01):
//   profile:<price|name|description>   the section of the product type the rule reads
//   shared:<unit>.<key>                a first-level key of one of the 8 shared units (`shared:thresholds.old_sku_max`)
// Written once here; the schema checks every entry with it and the cross-unit checks (phase 05) resolve it the same way.

import type { z } from 'zod';
import { SHARED_UNIT_SCHEMAS, isSharedUnitName, type SharedUnitName } from '../standard/schemas-shared';

export const PROFILE_SECTIONS = ['price', 'name', 'description'] as const;
export type ProfileSection = (typeof PROFILE_SECTIONS)[number];

export type CatalogParam =
  | { readonly kind: 'profile'; readonly section: ProfileSection }
  | { readonly kind: 'shared'; readonly unit: SharedUnitName; readonly key: string };

/** Keys a rule may name in a shared unit: its own fields, not the `decision` every unit carries. */
export function sharedUnitKeys(unit: SharedUnitName): string[] {
  const shape = (SHARED_UNIT_SCHEMAS[unit] as z.ZodObject).shape;
  return Object.keys(shape).filter((k) => k !== 'decision');
}

/** The parsed param, or the reason it is not valid. */
export function parseCatalogParam(param: string): CatalogParam | { readonly error: string } {
  const colon = param.indexOf(':');
  const [kind, rest] = colon < 0 ? [param, ''] : [param.slice(0, colon), param.slice(colon + 1)];
  if (kind === 'profile') {
    const section = PROFILE_SECTIONS.find((s) => s === rest);
    return section ? { kind, section } : { error: `profile section must be one of ${PROFILE_SECTIONS.join(', ')}, got '${rest}'` };
  }
  if (kind === 'shared') {
    const dot = rest.indexOf('.');
    const [unit, key] = dot < 0 ? [rest, ''] : [rest.slice(0, dot), rest.slice(dot + 1)];
    if (!isSharedUnitName(unit)) return { error: `unknown shared unit '${unit}'` };
    if (!key) return { error: `shared:${unit} needs a key: shared:${unit}.<key>` };
    return sharedUnitKeys(unit).includes(key) ? { kind, unit, key } : { error: `shared unit '${unit}' has no key '${key}'` };
  }
  return { error: `expected profile:<section> or shared:<unit>.<key>, got '${param}'` };
}
