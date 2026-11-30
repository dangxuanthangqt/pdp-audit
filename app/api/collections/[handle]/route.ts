// GET /api/collections/[handle]?<filters> → CollectionView (lib/views/types.ts). Unknown filter values fall back to
// the defaults (Python Filters.from_query); a never-scanned collection gives an empty, unscanned view.
import { getDbHandle } from '@/lib/db/client';
import { handle, routeParam } from '@/lib/views/api-boundary';
import { collectionView } from '@/lib/views/collection-view';
import { filtersFromQuery } from '@/lib/views/filters';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handle('api/collections/[handle]', async (request, ctx) => {
  const collection = await routeParam(ctx, 'handle');
  return Response.json(collectionView(getDbHandle(), collection, filtersFromQuery(new URL(request.url).searchParams)));
});
