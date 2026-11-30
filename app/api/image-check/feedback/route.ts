// "Đúng/Sai" on the AI image checks.
// POST {handle, checkKey, verdict: "correct" | "incorrect" | null, note?} → 200 {ok, handle, prompt_version, checked_at,
//   feedback: {<checkKey>: {verdict, note, at}}} (the current result's verdicts; null removes one).
//   404 the product has no image check; 400 unknown check key, bad verdict or note over 5000 characters.
// GET ?handle=<h> → the same object without `ok` (404 when never image-checked).
// GET → {accuracy: [{prompt_version, judged, correct, incorrect, accuracy, by_check}]}, every verdict ever given.
import { z } from 'zod';
import { getDbHandle } from '@/lib/db/client';
import { currentFeedback, feedbackAccuracy, FeedbackProblem, setFeedback, VERDICTS } from '@/lib/image-check/feedback';
import { Handle, handle, HttpError, Note, readJson } from '@/lib/views/api-boundary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Body = z.strictObject({ handle: Handle, checkKey: z.string().min(1).max(100), verdict: z.enum(VERDICTS).nullable(), note: Note.nullable().optional() });

export const POST = handle('api/image-check/feedback', async (request) => {
  const body = await readJson(request, Body);
  try {
    return Response.json({ ok: true, ...setFeedback(getDbHandle(), body) });
  } catch (e) {
    if (e instanceof FeedbackProblem) throw new HttpError(e.status, e.message);
    throw e;
  }
});

export const GET = handle('api/image-check/feedback', (request) => {
  const raw = new URL(request.url).searchParams.get('handle');
  if (raw === null) return Response.json({ accuracy: feedbackAccuracy(getDbHandle()) });
  const h = Handle.safeParse(raw);
  if (!h.success) throw new HttpError(400, 'Invalid handle.');
  const fb = currentFeedback(getDbHandle(), h.data);
  if (!fb) throw new HttpError(404, `Product ${h.data} has no image check yet.`);
  return Response.json(fb);
});
