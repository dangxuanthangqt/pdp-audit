// POST /api/collections/[handle]/done-all-pass {note?} → {ok, done}: mark Done every product of the collection that is
// not Done yet, has no FAIL / MANUAL / NO_REFERENCE row and no "Needs fix" review (Python views._all_pass).
import { z } from 'zod';
import { getDbHandle } from '@/lib/db/client';
import { productRow } from '@/lib/scan/product-store';
import { markDone } from '@/lib/signoff/done';
import { handle, Note, readJson, routeParam } from '@/lib/views/api-boundary';
import { isAllPass } from '@/lib/views/listing';
import { collectionProducts } from '@/lib/views/product-view';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Body = z.strictObject({ note: Note.nullable().optional() });

export const POST = handle('api/collections/done-all-pass', async (request, ctx) => {
  const collection = await routeParam(ctx, 'handle');
  const body = await readJson(request, Body);
  const h = getDbHandle();
  let done = 0;
  h.db.transaction(() => {
    for (const p of collectionProducts(h, collection).filter((x) => !x.done && isAllPass(x))) {
      const rec = productRow(h, p.handle);
      if (rec) {
        markDone(h, rec, body.note);
        done++;
      }
    }
  }, { behavior: 'immediate' }); // reads the listing, then writes: hold the write lock from BEGIN
  return Response.json({ ok: true, done });
});
