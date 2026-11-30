// POST /api/signoffs (Python /api/done, /api/undone, /api/signoff-note), by `action`:
//   {action: "done", handles, note?}     → {ok, done, skipped}   mark products Done (unknown handles are skipped)
//   {action: "undo", handle, key?}       → {ok}                  forget the sign-off of that product
//   {action: "note", handle | key, note} → {ok}                  404 when there is no sign-off
// The product key is derived from the handle; a `key` that no longer matches is a 409 (reload the page).
import { z } from 'zod';
import { getDbHandle } from '@/lib/db/client';
import { productRow } from '@/lib/scan/product-store';
import { markDone, setSignoffNote, undoDone } from '@/lib/signoff/done';
import { Handle, handle, HttpError, Note, readJson } from '@/lib/views/api-boundary';
import { keyFor } from '@/lib/views/review-mutations';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Key = z.string().min(1).max(300);
const Body = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('done'), handles: z.array(Handle).min(1).max(5000), note: Note.nullable().optional() }),
  z.strictObject({ action: z.literal('undo'), handle: Handle, key: Key.optional() }),
  z.strictObject({ action: z.literal('note'), handle: Handle.optional(), key: Key.optional(), note: Note.nullable() })
    .refine((b) => b.handle !== undefined || b.key !== undefined, 'give the product handle (or the sign-off key)'),
]);

export const POST = handle('api/signoffs', async (request) => {
  const body = await readJson(request, Body);
  const h = getDbHandle();
  if (body.action === 'done') {
    const skipped: string[] = [];
    let done = 0;
    h.db.transaction(() => {
      for (const x of body.handles) {
        const p = productRow(h, x);
        if (!p) skipped.push(x);
        else {
          markDone(h, p, body.note);
          done++;
        }
      }
    }, { behavior: 'immediate' }); // reads the products, then writes: hold the write lock from BEGIN
    return Response.json({ ok: true, done, skipped });
  }
  if (body.action === 'undo') {
    undoDone(h, keyFor(h, body.handle, body.key));
    return Response.json({ ok: true });
  }
  const key = body.handle !== undefined ? keyFor(h, body.handle, body.key) : body.key!;
  if (!setSignoffNote(h, key, body.note)) throw new HttpError(404, `No Done sign-off for '${key}'.`);
  return Response.json({ ok: true });
});
