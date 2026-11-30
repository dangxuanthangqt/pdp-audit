// POST /api/reviews/bulk {rows: [{handle, key?, item}], review_status?, note?} → {ok, updated} (Python
// /api/reviews/bulk). All rows in one transaction; any invalid row or unknown handle rejects the whole request.
import { z } from 'zod';
import { REVIEW_STATUSES } from '@/lib/checks/model';
import { getDbHandle } from '@/lib/db/client';
import { isCheckItem } from '@/lib/domain/check-items';
import { Handle, handle, HttpError, Note, readJson } from '@/lib/views/api-boundary';
import { applyReview } from '@/lib/views/review-mutations';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Row = z.strictObject({ handle: Handle, key: z.string().min(1).optional(), item: z.string().refine(isCheckItem, 'unknown check item') });
const Body = z.strictObject({
  rows: z.array(Row).min(1).max(5000),
  review_status: z.union([z.enum(REVIEW_STATUSES), z.literal(''), z.null()]).optional(),
  note: Note.nullable().optional(),
});

export const POST = handle('api/reviews/bulk', async (request) => {
  const body = await readJson(request, Body);
  if (body.review_status === undefined && body.note === undefined) throw new HttpError(400, 'Give review_status and/or note.');
  const h = getDbHandle();
  const change = { review_status: body.review_status, note: body.note };
  h.db.transaction(() => {
    for (const r of body.rows) applyReview(h, r, change);
  }, { behavior: 'immediate' }); // reads keys and statuses, then writes: hold the write lock from BEGIN
  return Response.json({ ok: true, updated: body.rows.length });
});
