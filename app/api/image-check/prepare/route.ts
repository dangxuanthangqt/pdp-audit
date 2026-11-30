// POST /api/image-check/prepare {collection, bubbles?, handles?, onlyChanged?, sentiment?, limit?, width?}: queue the
// `image-prepare` job (Python `image-batch`), which writes ai-queue/<collection>/ for Claude Code's /check-images.
//   202 {job}          queued (payload normalised: defaults bubbles false, handles null, onlyChanged true,
//                      sentiment "all", limit null, width 600)
//   409 {error, job}   the same job is already queued or running
//   400 / 413 / 415    bad body / over 1 MB / not application/json;  403 not this machine or cross-site
import { getDbHandle } from '@/lib/db/client';
import { enqueueImageJob } from '@/lib/image-check/enqueue-image-job';
import { ImagePreparePayload } from '@/lib/image-check/job-payloads';
import { handle, readJson } from '@/lib/views/api-boundary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = handle('api/image-check/prepare', async (request) => {
  const payload = await readJson(request, ImagePreparePayload);
  return enqueueImageJob(getDbHandle(), 'image-prepare', payload);
});
