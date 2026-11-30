// POST /api/sources/odoo/upload (multipart, field `file`): store the export under `<data>/odoo/uploads/`, run the cheap
// archive guard (zip central directory only), then queue an `odoo-load` job: the worker validates and loads the
// workbook (decision W1; a route handler never unpacks a workbook). 202 {job}; 400 for a refused file (stored copy
// removed); 413 above the size limit; 411 without Content-Length (the size must be known before the body is read).

import { NextResponse } from 'next/server';
import { getDbHandle } from '@/lib/db/client';
import { nowIso } from '@/lib/db/time';
import { enqueueUnique } from '@/lib/jobs/enqueue';
import { toJobContract } from '@/lib/jobs/job-contract';
import { jsonError, rejectCrossSite } from '@/lib/jobs/request-guards';
import { MAX_UPLOAD_BYTES, storeOdooUpload, UploadRefused } from '@/lib/jobs/odoo-upload';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Multipart overhead allowed on top of the file itself. */
const FORM_OVERHEAD = 64 * 1024;

export async function POST(request: Request): Promise<Response> {
  const refused = rejectCrossSite(request);
  if (refused) return refused;
  const length = Number(request.headers.get('content-length') ?? NaN);
  if (!Number.isFinite(length)) return jsonError(411, 'Content-Length is required for an upload.');
  if (length > MAX_UPLOAD_BYTES + FORM_OVERHEAD) return jsonError(413, `The file is larger than ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`);
  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get('file');
  } catch {
    return jsonError(400, 'Send the export as multipart/form-data with a "file" field.');
  }
  if (!(file instanceof File)) return jsonError(400, 'Send the export as multipart/form-data with a "file" field.');
  try {
    const upload = await storeOdooUpload(file, nowIso());
    const res = enqueueUnique(getDbHandle(), 'odoo-load', { force: false, upload }, { createdBy: 'web' });
    if (res.status !== 'created') return jsonError(409, 'This upload is already queued.');
    return NextResponse.json({ job: toJobContract(res.job), upload: { original_name: upload.originalName } }, { status: 202 });
  } catch (err) {
    if (err instanceof UploadRefused) return jsonError(err.status, err.message);
    console.error('[api/sources/odoo/upload] failed:', err);
    return jsonError(500, 'Could not store the upload.');
  }
}
