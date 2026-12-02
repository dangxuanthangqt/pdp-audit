// GET /api/rules/drafts/[id] → the draft (who, what kind, status; not its stored change nor the unit images kept for
// undo) and, while it is open, how it stands on the rules now (`now`: stale, canApply, blocking, warnings, diff).
// DELETE → discard an open draft ({ok: true}); an applied draft stays.

import { getDbHandle } from '@/lib/db/client';
import { DraftId, draftSummary, issueViews, mapDraftErrors } from '@/lib/rules/edit/draft-api-boundary';
import { evaluateRuleDraft } from '@/lib/rules/edit/evaluate-rule-draft';
import { discardDraft } from '@/lib/rules/edit/rule-drafts-store';
import { ensureRulesOnce } from '@/lib/rules/app-rule-source';
import { handle, routeParam } from '@/lib/views/api-boundary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handle('api/rules/drafts/[id]', (_request, ctx) =>
  mapDraftErrors(async () => {
    const id = Number(await routeParam(ctx, 'id', DraftId));
    const h = getDbHandle();
    ensureRulesOnce(h);
    const { draft, now } = evaluateRuleDraft(h, id);
    const { fileUnits, blocking, warnings, ...rest } = now ?? { fileUnits: undefined, blocking: [], warnings: [] };
    return Response.json({
      draft: draftSummary(draft),
      now: now && { ...rest, blocking: issueViews(blocking, fileUnits), warnings: issueViews(warnings, fileUnits) },
    });
  }),
);

export const DELETE = handle('api/rules/drafts/[id]', (_request, ctx) =>
  mapDraftErrors(async () => {
    discardDraft(getDbHandle(), Number(await routeParam(ctx, 'id', DraftId)));
    return Response.json({ ok: true });
  }),
);
