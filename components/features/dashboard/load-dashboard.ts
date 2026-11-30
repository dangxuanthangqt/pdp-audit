import { getDbHandle } from '@/lib/db/client';
import { dashboard } from '@/lib/views/dashboard';
import { guarded, ok, type Loaded } from '@/components/features/shared/load-result';
import type { Dashboard } from '@/lib/views/types';

/**
 * `views.dashboard(showAll)`: tiles, season panel, missing references, reopened Done, data ages and the collection list
 * (also used by /collections). `showAll` lists every published collection instead of the ones linked from the home page.
 * The season panel reads the holiday cache only (decision 2): a stale cache is reported (`seasons.calendar_stale`) and
 * refreshed by the `holidays` job, never during the render.
 */
export async function loadDashboard(options: { showAll: boolean }): Promise<Loaded<Dashboard>> {
  return guarded(async () => ok(await dashboard(getDbHandle(), { showAll: options.showAll })));
}
