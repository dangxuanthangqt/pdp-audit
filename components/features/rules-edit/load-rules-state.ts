// The one read of /rules/import (a server page): the state of the rules (ok, stale, empty, invalid), so the page can show the
// same banner as the Rules pages while the import stays usable: an import is the way out of an empty or broken set of rules.
// Never throws for a data problem (load-result.ts).

import { rulesStateOf, type RulesStateView } from '@/components/features/rules-reports/rules-page-state';
import { guarded, ok, type Loaded } from '@/components/features/shared/load-result';
import { loadAllRules, type LoadRulesResult } from '@/lib/rules/load-all-rules';

export async function loadRulesState(rules: () => LoadRulesResult = () => loadAllRules()): Promise<Loaded<RulesStateView>> {
  return guarded(() => ok(rulesStateOf(rules())));
}
