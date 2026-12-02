// PUT /api/rules/catalog-notes/[ruleId] {note, decision?} → the saved note   (lib/rules/catalog-notes)
// DELETE /api/rules/catalog-notes/[ruleId] → {deleted: true}   (also when there was no note)
// A person writes a note (1–2000 characters) and optionally a decision (who decided and the source are required) on a
// rule of the catalog. 404 for a code that is not in the catalog, 400 for a bad body, 415 without JSON. Not a rule
// change: no change set, no backup. The page reads the notes on the server, so there is no GET.

import { z } from 'zod';
import { getDbHandle } from '@/lib/db/client';
import { nowIso } from '@/lib/db/time';
import { CatalogNoteBody, isCatalogRuleId } from '@/lib/rules/catalog-notes/catalog-note-schema';
import { deleteCatalogNote, saveCatalogNote } from '@/lib/rules/catalog-notes/catalog-notes-store';
import { webActor } from '@/lib/rules/edit/rule-actor';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { HttpError } from '@/lib/jobs/request-guards';
import { handle, readJson, routeParam } from '@/lib/views/api-boundary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The rule code of the route, which must be in the catalog. */
async function catalogRuleId(ctx: { params: Promise<Record<string, string | undefined>> }): Promise<string> {
  const ruleId = await routeParam(ctx, 'ruleId', z.string().min(1).max(100));
  if (!isCatalogRuleId(ruleId, loadAllRules().model.catalog.map((r) => r.id))) throw new HttpError(404, `No rule ${JSON.stringify(ruleId)} in the catalog.`);
  return ruleId;
}

export const PUT = handle('catalog-notes-put', async (request, ctx) => {
  const ruleId = await catalogRuleId(ctx);
  const body = await readJson(request, CatalogNoteBody);
  return Response.json(saveCatalogNote(getDbHandle(), ruleId, body, { at: nowIso(), by: webActor() }));
});

export const DELETE = handle('catalog-notes-delete', async (_request, ctx) => {
  deleteCatalogNote(getDbHandle(), await catalogRuleId(ctx));
  return Response.json({ deleted: true });
});
