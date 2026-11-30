import { guarded, unavailable, type Loaded } from '@/components/features/shared/load-result';
import type { Filters, SeasonPanel, SeasonView } from '@/lib/views/types';

/**
 * `/season` index: the same panel as the Dashboard ("Priority – upcoming seasons"). The Python app had no index page, only
 * this panel, so the index shows it full-page with a link to each occasion. Pass B: `seasons.panel` from lib/season/panel.ts.
 */
export async function loadSeasonPanel(): Promise<Loaded<SeasonPanel>> {
  return guarded(() => unavailable());
}

/**
 * `views.season_view(occasion, filters)` for `/season/[slug]`. An unknown slug is `not_found` (404, as in Python); the slug is
 * resolved to an occasion with the seasons config (lib/season/seasons.ts, phase 05). Pass A: not connected yet.
 */
export async function loadSeason(slug: string, filters: Filters): Promise<Loaded<SeasonView>> {
  void slug;
  void filters;
  return guarded(() => unavailable());
}
