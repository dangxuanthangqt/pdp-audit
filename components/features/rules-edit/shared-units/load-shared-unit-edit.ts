// The one read of the shared settings edit page (server): the rules as they are now, the value of one of the 8 units, the schema's
// field descriptors, the Odoo field lists (from the validator's own export), the name a change will be recorded under, today's
// date. A rules problem never throws (load-result.ts); a rules state that blocks the checks still lets the page open: editing is the way out.

import { guarded, ok, type Loaded } from '@/components/features/shared/load-result';
import { rulesStateOf, type RulesStateView } from '@/components/features/rules-reports/rules-page-state';
import { ODOO_COMPONENT_FIELDS, ODOO_RECORD_FIELDS } from '@/lib/domain/odoo-product';
import { formFieldDescriptors } from '@/lib/rules/edit/form-field-descriptors';
import { webActor } from '@/lib/rules/edit/rule-actor';
import { loadAllRules, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import type { SharedUnitName } from '@/lib/rules/standard/schemas-shared';
import { REQUIRED_ODOO_FIELDS } from '@/lib/rules/standard/validate-shared-units';
import { todayInZone } from '../profile/load-profile-edit';
import type { FieldInfo } from '../profile/profile-field-info';
import type { OdooFields } from './unit-form-types';

export interface SharedUnitEditData {
  state: RulesStateView;
  /** The rules version the form was made from (the draft is made against it). */
  version: number;
  /** The unit as it is now (`{}` when the rules do not hold it: saving the form then writes it). */
  value: unknown;
  info: FieldInfo[];
  odoo: OdooFields;
  actor: string;
  today: string;
}

export async function loadSharedUnitEdit(unit: SharedUnitName, rules: () => LoadRulesResult = () => loadAllRules()): Promise<Loaded<SharedUnitEditData>> {
  return guarded(() => {
    const loaded = rules();
    return ok({
      state: rulesStateOf(loaded),
      version: Number(loaded.version),
      value: structuredClone(loaded.model.units.shared[unit] ?? {}),
      info: formFieldDescriptors(unit).map(({ path, required, enum: values }) => ({ path, required, ...(values && { enum: [...values] }) })),
      odoo: { required: REQUIRED_ODOO_FIELDS, all: [...ODOO_RECORD_FIELDS, ...ODOO_COMPONENT_FIELDS] },
      actor: webActor(),
      today: todayInZone(),
    });
  });
}
