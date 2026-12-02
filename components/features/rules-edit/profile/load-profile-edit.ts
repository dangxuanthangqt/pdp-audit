// The one read of the profile pages (server): the rules as they are now (loadAllRules), the profile to edit or to copy, the
// codes that exist (so the form can refuse a code that is taken), the names of the shared pattern sets, the schema's field
// descriptors, the name the change will be recorded under and today's date in the app's time zone. A profile that does not
// exist is `not_found` (the page 404s); a rules problem never throws (load-result.ts). A rules state that blocks the checks
// still lets the page open: editing is the way out of broken rules.

import { count, eq } from 'drizzle-orm';
import { guarded, notFound, ok, type Loaded } from '@/components/features/shared/load-result';
import { getDbHandle, type DbHandle } from '@/lib/db/client';
import { odooProducts } from '@/lib/db/schema/odoo';
import { rulesStateOf, type RulesStateView } from '@/components/features/rules-reports/rules-page-state';
import { formFieldDescriptors } from '@/lib/rules/edit/form-field-descriptors';
import { webActor } from '@/lib/rules/edit/rule-actor';
import { loadAllRules, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import { productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';
import { blankProfile, duplicateOf } from './profile-duplicate';
import type { FieldInfo } from './profile-field-info';
import type { ExistingProfile } from './profile-slug-guard';

export interface ProfileEditData {
  state: RulesStateView;
  /** The rules version the form was made from (the draft is made against it). */
  version: number;
  /** The profile to edit; the copy to start from (add page with `from`); null: a blank add page. */
  value: ProductType | null;
  originalSlug: string | null;
  /** The configuration of the profile an add page was duplicated from. */
  duplicateOf: string | null;
  /** The value the add page counts changes against: the copy (or null, a blank profile) before `configuration` was filled in. Absent without one. */
  baseline?: ProductType | null;
  /** The configuration an Odoo value brought (`?configuration=`), already in `value`. */
  fromOdoo?: { configuration: string; /** Products of the loaded Odoo file with it; null: none (no file loaded). */ products: number | null };
  existing: ExistingProfile[];
  patternSets: string[];
  info: FieldInfo[];
  actor: string;
  today: string;
}

export type ProfileTarget = { mode: 'edit'; slug: string } | { mode: 'new'; from?: string; configuration?: string };

/** The longest configuration `?configuration=` may carry. */
export const MAX_CONFIGURATION_PARAM = 200;

/** The `?configuration=` of the add page as the loader takes it: trimmed, not empty, at most 200 characters (else ignored). */
export function configurationParam(raw: string | string[] | undefined): string | undefined {
  const text = typeof raw === 'string' ? raw.trim() : '';
  return text !== '' && text.length <= MAX_CONFIGURATION_PARAM ? text : undefined;
}

/** Today as `YYYY-MM-DD` in the app's time zone (the day a decision would be dated). */
export function todayInZone(now = new Date(), zone = process.env.PDP_TIMEZONE?.trim() || Intl.DateTimeFormat().resolvedOptions().timeZone): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** The products of the loaded Odoo file with this configuration; null when there are none or the count cannot be read (a banner count is not worth the page). */
function odooProductCount(handle: () => Pick<DbHandle, 'db'>, configuration: string): number | null {
  try {
    const n = handle().db.select({ n: count() }).from(odooProducts).where(eq(odooProducts.configuration, configuration)).get()?.n ?? 0;
    return n > 0 ? n : null;
  } catch (err) {
    console.error('[odoo-products] count failed:', err);
    return null;
  }
}

export async function loadProfileEdit(
  target: ProfileTarget,
  rules: () => LoadRulesResult = () => loadAllRules(),
  handle: () => Pick<DbHandle, 'db'> = getDbHandle,
): Promise<Loaded<ProfileEditData>> {
  return guarded(() => {
    const loaded = rules();
    const profiles = loaded.model.units.productTypes;
    const existing = profiles.map((p) => ({ slug: productTypeSlug(p.configuration), configuration: p.configuration }));
    const find = (slug: string) => profiles.find((p) => productTypeSlug(p.configuration) === slug);
    const source = target.mode === 'edit' ? find(target.slug) : target.from === undefined ? undefined : find(target.from);
    if ((target.mode === 'edit' || target.from !== undefined) && !source) return notFound();
    const copy = !source ? null : target.mode === 'edit' ? structuredClone(source) : duplicateOf(source);
    const configuration = target.mode === 'new' ? target.configuration : undefined;
    const value = configuration === undefined ? copy : { ...(copy ?? blankProfile('')), configuration };
    return ok({
      state: rulesStateOf(loaded),
      version: Number(loaded.version),
      value,
      originalSlug: target.mode === 'edit' ? target.slug : null,
      duplicateOf: target.mode === 'new' && source ? source.configuration : null,
      ...(configuration !== undefined && { baseline: copy, fromOdoo: { configuration, products: odooProductCount(handle, configuration) } }),
      existing,
      patternSets: Object.keys(loaded.model.units.shared.naming?.pattern_sets ?? {}),
      info: formFieldDescriptors('product-type').map(({ path, required, enum: values }) => ({ path, required, ...(values && { enum: [...values] }) })),
      actor: webActor(),
      today: todayInZone(),
    });
  });
}
