import { guarded, unavailable, type Loaded } from '@/components/features/shared/load-result';
import type { Dashboard } from '@/lib/views/types';

/**
 * `views.dashboard(showAll)` as a DTO: tiles, season panel, missing references, reopened Done, data ages and the collection
 * list (also used by /collections). Pass A: lib/views/dashboard.ts (phase 06) is not there yet. Pass B wraps it with the
 * app database; `showAll` lists every published collection instead of the ones linked from the home page.
 */
export async function loadDashboard(options: { showAll: boolean }): Promise<Loaded<Dashboard>> {
  void options;
  return guarded(() => unavailable());
}
