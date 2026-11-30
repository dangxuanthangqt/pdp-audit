// POST /api/image-check/import {batch, file?}: queue the `image-import` job for the results of a batch folder
// (ai-queue/<batch>/results/*.json, all files or none) or for one file of it (`file`: a name in results/). The body
// never carries a path: the route builds it from a handle and a plain file name.
//   202 {job}          queued, payload {path: "<batch>" | "<batch>/results/<file>"}
//   404 {error}        no such batch folder / no results file yet
//   409 {error, job}   the same import is already queued or running
//   400 / 413 / 415 / 403 as the other mutations
import { z } from 'zod';
import { getDbHandle } from '@/lib/db/client';
import { enqueueImageJob } from '@/lib/image-check/enqueue-image-job';
import { ImageImportPayload } from '@/lib/image-check/job-payloads';
import { QueuePathRefused, RESULTS_DIR, resultsFilesIn } from '@/lib/image-check/queue-paths';
import { Handle, handle, HttpError, readJson } from '@/lib/views/api-boundary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Body = z.strictObject({
  batch: Handle,
  file: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,200}\.json$/, 'a results file name such as part-1.json').optional(),
});

export const POST = handle('api/image-check/import', async (request) => {
  const body = await readJson(request, Body);
  const payload = ImageImportPayload.parse({ path: body.file ? `${body.batch}/${RESULTS_DIR}/${body.file}` : body.batch });
  try {
    resultsFilesIn(payload.path);
  } catch (e) {
    if (e instanceof QueuePathRefused) throw new HttpError(404, e.message);
    throw e;
  }
  return enqueueImageJob(getDbHandle(), 'image-import', payload);
});
