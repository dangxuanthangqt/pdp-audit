// POST /api/rules/drafts → prepare a rules change and keep it as a draft to review (lib/rules/edit/create-rule-draft.ts):
//   multipart/form-data, field `file`    import a rules file (.json, at most 2 MB; Content-Length required)
//   JSON {unit, value, baseVersion?}     a hand edit of one unit (`value` null removes a product type)
//   JSON {units: [{unit, value}], baseVersion?}   several units at once
//   JSON {undoOf: <change set id>}       the reverse of a change set made by an import, an edit or an undo
//   JSON ... + `check: true`             only check, nothing is stored (a form validating as the person types)
// 200/201 {draftId, canApply, nothingChanged, blocking, warnings, diff, rulesVersion, file?}: `draftId` is null when
// nothing was stored (it blocks, it changes nothing, or it was only checked). `file` (an upload): {fileName, scope,
// rulesVersion, sha256} (sha256 of the uploaded bytes, the one in the history's source_ref). A stored draft also queues
// its `rules-impact` job (GET /api/rules/drafts/[id] says how it stands). 409 {error, code}: the rules moved on
// since `baseVersion` (RULES_VERSION_CONFLICT) or an undo is refused (UNDO_*). 413/415/411/400 for a bad file or body.

import { z } from 'zod';
import { getDbHandle } from '@/lib/db/client';
import { createRuleDraft, type DraftOutcome } from '@/lib/rules/edit/create-rule-draft';
import { mapDraftErrors, outcomeBody } from '@/lib/rules/edit/draft-api-boundary';
import { queueImpactJobSafely } from '@/lib/rules/edit/impact-job-queue';
import { webActor } from '@/lib/rules/edit/rule-actor';
import { MAX_RULE_FILE_BYTES, readRuleFileUpload } from '@/lib/rules/edit/rule-file-upload';
import { createUndoDraft } from '@/lib/rules/edit/undo-draft';
import { ensureRulesOnce } from '@/lib/rules/app-rule-source';
import { HttpError, jsonError } from '@/lib/jobs/request-guards';
import { handle, readJson } from '@/lib/views/api-boundary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Multipart overhead allowed on top of the file itself. */
const FORM_OVERHEAD = 64 * 1024;
const MAX_UNITS = 100;

const Version = z.number().int().nonnegative().optional();
const UnitEdit = z.strictObject({ unit: z.string().min(1).max(200), value: z.unknown() });
const One = z.strictObject({ unit: z.string().min(1).max(200), value: z.unknown(), baseVersion: Version, check: z.boolean().optional() });
const Many = z.strictObject({ units: z.array(UnitEdit).min(1).max(MAX_UNITS), baseVersion: Version, check: z.boolean().optional() });
const Undo = z.strictObject({ undoOf: z.number().int().positive() });
const Body = z.union([Undo, Many, One]);

/** `z.unknown()` accepts a missing key: a unit edit must say its value (null removes). */
const hasValues = (b: unknown): boolean => {
  const o = b as { value?: unknown; units?: { value?: unknown }[] };
  return 'units' in o ? o.units!.every((u) => 'value' in u) : !('unit' in o) || 'value' in o;
};

/** The answer for an outcome; a stored draft gets its impact job queued first. */
async function answer(h: ReturnType<typeof getDbHandle>, out: DraftOutcome, sha256?: string): Promise<Response> {
  if (out.draftId !== null) await queueImpactJobSafely(h, out.draftId);
  const body = outcomeBody(out);
  return Response.json(sha256 === undefined ? body : { ...body, file: { ...body.file, sha256 } }, { status: out.draftId === null ? 200 : 201 });
}

async function importFile(request: Request): Promise<Response> {
  const length = Number(request.headers.get('content-length') ?? NaN);
  if (!Number.isFinite(length)) return jsonError(411, 'Content-Length is required for an upload.');
  if (length > MAX_RULE_FILE_BYTES + FORM_OVERHEAD) return jsonError(413, `The file is larger than ${MAX_RULE_FILE_BYTES / 1024 / 1024} MB.`);
  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get('file');
  } catch {
    return jsonError(400, 'Send the rules file as multipart/form-data with a "file" field.');
  }
  if (!(file instanceof File)) return jsonError(400, 'Send the rules file as multipart/form-data with a "file" field.');
  const upload = await readRuleFileUpload(file);
  const change = { kind: 'file', text: upload.text, fileName: upload.fileName } as const;
  const h = getDbHandle();
  return answer(h, createRuleDraft(h, { change, kind: 'import', actor: webActor(), fileSha256: upload.sha256 }), upload.sha256);
}

export const POST = handle('api/rules/drafts', (request) =>
  mapDraftErrors(async () => {
    const h = getDbHandle();
    ensureRulesOnce(h);
    if ((request.headers.get('content-type') ?? '').toLowerCase().startsWith('multipart/form-data')) return importFile(request);
    const body = await readJson(request, Body);
    if (!hasValues(body)) throw new HttpError(400, 'Invalid request: every unit needs a "value" (null removes a product type).');
    if ('undoOf' in body) {
      return answer(h, createUndoDraft(h, body.undoOf, webActor()));
    }
    const change = 'units' in body ? ({ kind: 'units', units: body.units } as const) : ({ kind: 'unit', unit: body.unit, value: body.value } as const);
    return answer(h, createRuleDraft(h, { change, kind: 'ui', actor: webActor(), baseVersion: body.baseVersion, check: body.check }));
  }),
);
