// POST /api/rules/try/[unit]  unit = seasons | collection-children | odoo-columns   (lib/rules/try)
// "Try it" for the three shared groups that no check reads, so the impact of a change is always 0 for them. Each answers what the
// group really does with the values as edited, without saving anything:
//   seasons              {occasion: {keywords, exclude_keywords}, others: [{name, keywords, exclude_keywords}]}
//                        → {matched: [{handle, title}], total, alsoClaimedBy: {handle: [occasion]}, collectionsRefreshedAt}
//   collection-children  {parents: [{parent, children: [handle]}]}
//                        → {unknownHandles: [{parent, handle}], unknownParents, checked, ok, collectionsRefreshedAt}
//   odoo-columns         {columns: [{field, header}]}   (the header row of the newest export in the upload folder is read)
//                        → {file: {name, modifiedAt} | null, readable, missingRequired, notFoundHeaders, ok}
// Read only: no rule change, no draft, no job. The caller never names a file. 404 for any other unit, 400 for a bad body (extra
// keys included), 415 without JSON, 413 for a body over 1 MB.

import { getDbHandle } from '@/lib/db/client';
import { HttpError } from '@/lib/jobs/request-guards';
import { tryCollectionChildren } from '@/lib/rules/try/try-collection-children';
import { tryOdooColumns } from '@/lib/rules/try/try-odoo-columns';
import { CollectionChildrenTryBody, OdooColumnsTryBody, SeasonsTryBody, TRY_UNITS, type TryUnit } from '@/lib/rules/try/try-schemas';
import { trySeasonOccasion } from '@/lib/rules/try/try-season-occasion';
import { handle, readJson } from '@/lib/views/api-boundary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = handle('api/rules/try', async (request, ctx) => {
  const unit = (await ctx.params).unit;
  if (!TRY_UNITS.includes(unit as TryUnit)) throw new HttpError(404, `There is nothing to try for ${JSON.stringify(unit)}.`);
  switch (unit as TryUnit) {
    case 'seasons': {
      const { occasion, others } = await readJson(request, SeasonsTryBody);
      return Response.json(trySeasonOccasion(getDbHandle(), occasion, others));
    }
    case 'collection-children':
      return Response.json(tryCollectionChildren(getDbHandle(), (await readJson(request, CollectionChildrenTryBody)).parents));
    case 'odoo-columns':
      return Response.json(await tryOdooColumns((await readJson(request, OdooColumnsTryBody)).columns));
  }
});
