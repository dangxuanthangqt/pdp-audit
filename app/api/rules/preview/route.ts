// POST /api/rules/preview → how a profile being typed would check a few real products (lib/rules/preview/run-sample-preview.ts):
//   JSON {unit: "product-types/<slug>", value, baseVersion}   the profile as the form holds it (never null: no delete preview)
// 200 {rows: [{handle, title, item, before: {status, reason}, after: {status, reason}}], sampled, total, done}: every check item of
// up to 10 products of the profile's configuration (sampled), out of all its products with check results (total);
// `done`: the handles of sampled products signed off as Done (the full run does not re-check them by itself).
// 200 {issues}: the value does not hold together (the same checks as a draft, nothing stored), so there is nothing to run.
// 409 {error, code: RULES_VERSION_CONFLICT}: the rules moved on since `baseVersion` (the form must be reloaded).
// 400 a unit that is not a profile or a bad body, 415 not JSON, 413 a body over 1 MB (as /api/rules/drafts).
// Read only: no draft, no job, no change set.

import { z } from 'zod';
import { getDbHandle } from '@/lib/db/client';
import { ensureRulesOnce } from '@/lib/rules/app-rule-source';
import { issueViews, mapDraftErrors } from '@/lib/rules/edit/draft-api-boundary';
import { runSamplePreview } from '@/lib/rules/preview/run-sample-preview';
import { handle, HttpError, readJson } from '@/lib/views/api-boundary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Body = z.strictObject({
  unit: z.string().max(200).regex(/^product-types\/[^/]+$/, 'only a product profile (product-types/<slug>) can be previewed'),
  value: z.unknown(),
  baseVersion: z.number().int().nonnegative(),
});

export const POST = handle('api/rules/preview', (request) =>
  mapDraftErrors(async () => {
    const h = getDbHandle();
    ensureRulesOnce(h);
    const body = await readJson(request, Body);
    // `z.unknown()` accepts a missing key; a preview needs the profile itself.
    if (body.value === undefined || body.value === null) throw new HttpError(400, 'Invalid request: "value" must be the profile to preview.');
    const out = runSamplePreview(h, { unit: body.unit, value: body.value, baseVersion: body.baseVersion });
    if (out.kind === 'issues') return Response.json({ issues: issueViews(out.issues) });
    return Response.json({ rows: out.rows, sampled: out.sampled, total: out.total, done: out.done });
  }),
);
