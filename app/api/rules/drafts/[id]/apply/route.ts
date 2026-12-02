// POST /api/rules/drafts/[id]/apply {reason} → apply the draft as ONE change set (lib/rules/edit/apply-rule-draft.ts):
// an import or an undo is backed up first. 200 {changeSetId, rulesVersion, backup} (`backup`: the file name, null for a
// hand edit). 400 reason not 1–500 characters; 404 no such draft; 409 {code}: RULES_VERSION_CONFLICT (the rules moved
// on: make the change again), DRAFT_NOT_OPEN, DRAFT_BLOCKED (+ `blocking`), NOTHING_TO_APPLY; 500 BACKUP_FAILED (nothing
// was changed).

import path from 'node:path';
import { z } from 'zod';
import { getDbHandle } from '@/lib/db/client';
import { applyRuleDraft } from '@/lib/rules/edit/apply-rule-draft';
import { DraftId, mapDraftErrors } from '@/lib/rules/edit/draft-api-boundary';
import { ensureRulesOnce } from '@/lib/rules/app-rule-source';
import { handle, readJson, routeParam } from '@/lib/views/api-boundary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Body = z.strictObject({ reason: z.string() });

export const POST = handle('api/rules/drafts/[id]/apply', (request, ctx) =>
  mapDraftErrors(async () => {
    const id = Number(await routeParam(ctx, 'id', DraftId));
    const { reason } = await readJson(request, Body);
    const h = getDbHandle();
    ensureRulesOnce(h);
    const done = applyRuleDraft(h, id, reason);
    return Response.json({ changeSetId: done.changeSetId, rulesVersion: done.rulesVersion, backup: done.backupFile ? path.basename(done.backupFile) : null });
  }),
);
