// Loader of the dashboard banner about new Odoo values (plan 261201-1055 phase 07; UI phase 10 adds the banner and calls
// this, the dashboard loader is not changed): the values still `new` that the current rules do not name, with the
// configurations that have no product type, at most `limit` (default 50) plus the total. Data only: the sentence
// ("Odoo has a new license value: 'Bluey' (12 products)") is the UI's. The rules of the last good reading are used even
// while they are stale (only a value they name is left out).

import { getDbHandle, type DbHandle } from '@/lib/db/client';
import { loadAllRules, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import { unknownOdooValues, type UnknownOdooValues } from '@/lib/views/unknown-odoo-values-read-model';
import { guarded, ok, type Loaded } from '@/components/features/shared/load-result';

export async function loadUnknownOdooValues(
  opts: { limit?: number } = {},
  deps: { handle: () => Pick<DbHandle, 'db'>; rules: () => LoadRulesResult } = { handle: getDbHandle, rules: () => loadAllRules() },
): Promise<Loaded<UnknownOdooValues>> {
  return guarded(() => ok(unknownOdooValues(deps.handle(), deps.rules().model.units, opts)));
}
