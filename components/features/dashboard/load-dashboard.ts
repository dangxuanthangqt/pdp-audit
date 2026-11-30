import { getDbHandle } from '@/lib/db/client';
import { dashboard } from '@/lib/views/dashboard';
import { guarded, ok, type Loaded } from '@/components/features/shared/load-result';
import type { Dashboard } from '@/lib/views/types';

/**
 * `views.dashboard(showAll)`: tiles, season panel, missing references, reopened Done, data ages and the collection list
 * (also used by /collections). `showAll` lists every published collection instead of the ones linked from the home page.
 * The season calendar refreshes itself when stale (a failure is recorded in the panel, it never breaks the page).
 */
export async function loadDashboard(options: { showAll: boolean }): Promise<Loaded<Dashboard>> {
  return guarded(async () => ok(await dashboard(getDbHandle(), { showAll: options.showAll })));
}
