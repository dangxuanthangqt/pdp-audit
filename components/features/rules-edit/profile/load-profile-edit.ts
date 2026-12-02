// The one read of the profile pages (server): the rules as they are now (loadAllRules), the profile to edit or to copy, the
// codes that exist (so the form can refuse a code that is taken), the names of the shared pattern sets, the schema's field
// descriptors, the name the change will be recorded under and today's date in the app's time zone. A profile that does not
// exist is `not_found` (the page 404s); a rules problem never throws (load-result.ts). A rules state that blocks the checks
// still lets the page open: editing is the way out of broken rules.

import { guarded, notFound, ok, type Loaded } from '@/components/features/shared/load-result';
import { rulesStateOf, type RulesStateView } from '@/components/features/rules-reports/rules-page-state';
import { formFieldDescriptors } from '@/lib/rules/edit/form-field-descriptors';
import { webActor } from '@/lib/rules/edit/rule-actor';
import { loadAllRules, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import { productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';
import { duplicateOf } from './profile-duplicate';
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
  existing: ExistingProfile[];
  patternSets: string[];
  info: FieldInfo[];
  actor: string;
  today: string;
}

export type ProfileTarget = { mode: 'edit'; slug: string } | { mode: 'new'; from?: string };

/** Today as `YYYY-MM-DD` in the app's time zone (the day a decision would be dated). */
export function todayInZone(now = new Date(), zone = process.env.PDP_TIMEZONE?.trim() || Intl.DateTimeFormat().resolvedOptions().timeZone): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export async function loadProfileEdit(target: ProfileTarget, rules: () => LoadRulesResult = () => loadAllRules()): Promise<Loaded<ProfileEditData>> {
  return guarded(() => {
    const loaded = rules();
    const profiles = loaded.model.units.productTypes;
    const existing = profiles.map((p) => ({ slug: productTypeSlug(p.configuration), configuration: p.configuration }));
    const find = (slug: string) => profiles.find((p) => productTypeSlug(p.configuration) === slug);
    const source = target.mode === 'edit' ? find(target.slug) : target.from === undefined ? undefined : find(target.from);
    if ((target.mode === 'edit' || target.from !== undefined) && !source) return notFound();
    const value = !source ? null : target.mode === 'edit' ? structuredClone(source) : duplicateOf(source);
    return ok({
      state: rulesStateOf(loaded),
      version: Number(loaded.version),
      value,
      originalSlug: target.mode === 'edit' ? target.slug : null,
      duplicateOf: target.mode === 'new' && source ? source.configuration : null,
      existing,
      patternSets: Object.keys(loaded.model.units.shared.naming?.pattern_sets ?? {}),
      info: formFieldDescriptors('product-type').map(({ path, required, enum: values }) => ({ path, required, ...(values && { enum: [...values] }) })),
      actor: webActor(),
      today: todayInZone(),
    });
  });
}
