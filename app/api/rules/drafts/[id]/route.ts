// GET /api/rules/drafts/[id] → the draft (who, what kind, status; not its stored change nor the unit images kept for
// undo), how it stands on the rules now while it is open (`now`: stale, canApply, blocking, warnings, diff) and the
// impact preview: `impact` {status: queued | running | done | stale | failed, summary? (done), code? (failed)}, see
// lib/rules/edit/impact-state.ts and impact-summary.ts for the summary. An open draft whose job is not there (no job,
// the job row gone, a job done without a result) has its job queued again by this read and answers `queued`.
// DELETE → discard an open draft ({ok: true}) and cancel its impact job; an applied draft stays.

import { getDbHandle } from '@/lib/db/client';
import { DraftId, draftSummary, issueViews, mapDraftErrors } from '@/lib/rules/edit/draft-api-boundary';
import { evaluateRuleDraft } from '@/lib/rules/edit/evaluate-rule-draft';
import { requeueUnmeasured } from '@/lib/rules/edit/impact-job-queue';
import { impactView } from '@/lib/rules/edit/impact-state';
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
      impact: requeueUnmeasured(h, draft, impactView(h, draft, now?.rulesVersion ?? null)),
    });
  }),
);

export const DELETE = handle('api/rules/drafts/[id]', (_request, ctx) =>
  mapDraftErrors(async () => {
    discardDraft(getDbHandle(), Number(await routeParam(ctx, 'id', DraftId)));
    return Response.json({ ok: true });
  }),
);
