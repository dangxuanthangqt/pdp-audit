// GET /api/export → xlsx download (Python /export.xlsx):
//   ?season=<slug>&<filters>      the Part B list of a season page
//   ?collection=<handle>&<filters> one collection, only what the page shows
//   (neither)                      every scanned collection, all rows
import { getDbHandle } from '@/lib/db/client';
import { nowIso } from '@/lib/db/time';
import { buildWorkbook, scannedCollections } from '@/lib/export/build-workbook';
import { isValidHandle } from '@/lib/fetch/storefront';
import { loadSeasonsConfig } from '@/lib/rules/rule-sets';
import { occasionFromSlug, slug } from '@/lib/season/seasons';
import { handle, HttpError } from '@/lib/views/api-boundary';
import { filtersFromQuery } from '@/lib/views/filters';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const GET = handle('api/export', async (request) => {
  const q = new URL(request.url).searchParams;
  const season = q.get('season')?.trim() ?? '';
  const collection = q.get('collection')?.trim() ?? '';
  const h = getDbHandle();
  let content: Buffer;
  let name: string;
  if (season) {
    const cfg = loadSeasonsConfig();
    const occasion = occasionFromSlug(cfg, season);
    if (!occasion) throw new HttpError(404, `Unknown occasion: ${season.slice(0, 80)}`);
    content = await buildWorkbook(h, [], [occasion, filtersFromQuery(q), cfg]);
    name = `pdp-audit-season-${slug(occasion)}`;
  } else if (collection) {
    if (!isValidHandle(collection)) throw new HttpError(400, 'Invalid collection: not a valid collection handle');
    content = await buildWorkbook(h, [[collection, filtersFromQuery(q)]]);
    name = `pdp-audit-${collection}`;
  } else {
    content = await buildWorkbook(h, scannedCollections(h).map((x) => [x, null]));
    name = 'pdp-audit-all';
  }
  const stamp = nowIso().slice(0, 16).replace(/-/g, '').replace('T', '-').replace(':', '');
  return new Response(new Uint8Array(content), {
    headers: { 'content-type': XLSX, 'content-disposition': `attachment; filename="${name}-${stamp}.xlsx"`, 'cache-control': 'no-store' },
  });
});
