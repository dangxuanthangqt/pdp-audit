// GET /api/season/[slug]?<filters> → SeasonView (lib/views/types.ts); 404 for a slug that names no occasion of the
// seasons (rule unit shared/seasons).
import { getDbHandle } from '@/lib/db/client';
import { loadSeasonsConfig } from '@/lib/rules/rule-sets';
import { occasionFromSlug } from '@/lib/season/seasons';
import { handle, HttpError, routeParam } from '@/lib/views/api-boundary';
import { filtersFromQuery } from '@/lib/views/filters';
import { seasonView } from '@/lib/views/season-view';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handle('api/season/[slug]', async (request, ctx) => {
  const slug = await routeParam(ctx, 'slug');
  const cfg = loadSeasonsConfig();
  const occasion = occasionFromSlug(cfg, slug);
  if (!occasion) throw new HttpError(404, `Unknown occasion: ${slug}`);
  return Response.json(seasonView(getDbHandle(), occasion, filtersFromQuery(new URL(request.url).searchParams), cfg));
});
