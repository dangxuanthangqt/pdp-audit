// GET /api/collections[?all=1] → {collections, collections_total, collections_on_site, links_known}: the dashboard's
// collections table (only the collections linked from the home page unless all=1).
import { getDbHandle } from '@/lib/db/client';
import { handle } from '@/lib/views/api-boundary';
import { collectionsOverview } from '@/lib/views/dashboard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handle('api/collections', (request) => {
  const all = new URL(request.url).searchParams.get('all') === '1';
  const { rows, linksKnown } = collectionsOverview(getDbHandle());
  return Response.json({
    collections: all ? rows : rows.filter((c) => c.on_site), collections_total: rows.length,
    collections_on_site: rows.filter((c) => c.on_site).length, links_known: linksKnown,
  });
});
