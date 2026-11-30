// GET /api/image-check/status?collection=<handle>[&bubbles=0] → {status, batch, prompt_version}
//   status: image-check progress of the page and (default) its bubbles, Python `image-status` (lib/image-check/status.ts)
//   batch: the collection's folder in the AI queue (manifest summary, parts, results files) or null (batch-info.ts)
//   prompt_version: the prompt the next batch is prepared with
// 400 without a valid collection handle or with a bubbles value other than 0/1/true/false.
import { z } from 'zod';
import { getDbHandle } from '@/lib/db/client';
import { batchInfo } from '@/lib/image-check/batch-info';
import { PROMPT_VERSION } from '@/lib/image-check/prompt-version';
import { imageStatus } from '@/lib/image-check/status';
import { Handle, handle, HttpError } from '@/lib/views/api-boundary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Query = z.object({ collection: Handle, bubbles: z.enum(['0', '1', 'true', 'false']).default('1') });

export const GET = handle('api/image-check/status', (request) => {
  const q = Query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!q.success) throw new HttpError(400, 'Give ?collection=<handle> and optionally bubbles=0 or 1.');
  const bubbles = q.data.bubbles === '1' || q.data.bubbles === 'true';
  return Response.json({
    status: imageStatus(getDbHandle(), q.data.collection, { bubbles }), batch: batchInfo(q.data.collection), prompt_version: PROMPT_VERSION,
  });
});
