import { getDbHandle } from '@/lib/db/client';
import { loadSeasonsConfig } from '@/lib/rules/rule-sets';
import { occasionFromSlug } from '@/lib/season/seasons';
import { dashboard } from '@/lib/views/dashboard';
import { seasonView } from '@/lib/views/season-view';
import { guarded, notFound, ok, type Loaded } from '@/components/features/shared/load-result';
import type { Filters, SeasonPanel, SeasonView } from '@/lib/views/types';

/**
 * `/season` index: the panel of the Dashboard ("Priority – upcoming seasons"), full page. The Python app had no index page,
 * only this panel, so the index shows the same data with a link to each occasion.
 */
export async function loadSeasonPanel(): Promise<Loaded<SeasonPanel>> {
  return guarded(async () => ok((await dashboard(getDbHandle())).seasons));
}

/** `views.season_view(occasion, filters)` for `/season/[slug]`. A slug that names no occasion of the seasons (rule unit shared/seasons) is `not_found`. */
export async function loadSeason(slug: string, filters: Filters): Promise<Loaded<SeasonView>> {
  return guarded(() => {
    const cfg = loadSeasonsConfig();
    const occasion = occasionFromSlug(cfg, slug);
    return occasion ? ok(seasonView(getDbHandle(), occasion, filters, cfg)) : notFound();
  });
}
