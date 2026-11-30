// POST /api/reviews {handle, key?, item, review_status?, note?, rule_wrong?} → {ok, review_status, note, rule_wrong}
// (Python POST /api/review). An omitted field is left unchanged; "" / null clears it. 400 bad item / status,
// 404 unknown handle, 409 stale key.
import { z } from 'zod';
import { REVIEW_STATUSES } from '@/lib/checks/model';
import { getDbHandle } from '@/lib/db/client';
import { isCheckItem } from '@/lib/domain/check-items';
import { Handle, handle, Note, readJson } from '@/lib/views/api-boundary';
import { applyReview } from '@/lib/views/review-mutations';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Body = z.strictObject({
  handle: Handle, key: z.string().min(1).optional(), item: z.string().refine(isCheckItem, 'unknown check item'),
  review_status: z.union([z.enum(REVIEW_STATUSES), z.literal(''), z.null()]).optional(), note: Note.nullable().optional(),
  rule_wrong: z.boolean().optional(),
});

export const POST = handle('api/reviews', async (request) => {
  const body = await readJson(request, Body);
  const res = applyReview(getDbHandle(), body);
  return Response.json({ ok: true, ...res });
});
