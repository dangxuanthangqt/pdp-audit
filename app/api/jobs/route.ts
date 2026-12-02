// POST /api/jobs {type, payload}: queue a background job (validated with Zod; handles must be plain Shopify handles).
//   202 {job}                       queued
//   409 {error, job}                the same job is already queued or running (the page follows that one)
//   422 {error, rules}              a checking job while a rule file is invalid (decision W4)
//   400 {error, issues}             bad body
//   413 / 415                       body over 16 KB (Content-Length checked before reading) / not application/json
// GET /api/jobs?status=queued|running|done|failed&limit=N: {jobs, server_now}: the latest jobs (Job contract), newest first, and
//   the server clock in the format of started_at (the browser needs it: started_at is server-local time).
//   `status` takes one value or a comma-separated list (`running,queued`); an unknown value is a 400.

import { desc, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { getDbHandle } from '@/lib/db/client';
import { jobs } from '@/lib/db/schema/jobs';
import { nowIso } from '@/lib/db/time';
import { JOB_STATUSES } from '@/lib/domain/job-status';
import { enqueueUnique } from '@/lib/jobs/enqueue';
import { toJobContract } from '@/lib/jobs/job-contract';
import { JobRequest } from '@/lib/jobs/job-types';
import { HttpError, isJsonRequest, jsonError, readBodyText, rejectCrossSite } from '@/lib/jobs/request-guards';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 16 * 1024;

export async function POST(request: Request): Promise<Response> {
  const refused = rejectCrossSite(request);
  if (refused) return refused;
  if (!isJsonRequest(request)) return jsonError(415, 'Send the request body as application/json.');
  let body: unknown;
  try {
    body = JSON.parse((await readBodyText(request, MAX_BODY_BYTES)) || '{}');
  } catch (err) {
    if (err instanceof HttpError) return jsonError(err.status, err.message);
    return jsonError(400, 'The request body is not JSON.');
  }
  const parsed = JobRequest.safeParse(body);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.') || '(body)'}: ${i.message}`);
    return jsonError(400, `Invalid job request: ${issues.join('; ')}`, { issues });
  }
  const { type, payload } = parsed.data;
  try {
    const res = enqueueUnique(getDbHandle(), type, payload, { createdBy: 'web' });
    if (res.status === 'rules-invalid') return jsonError(422, 'The rule files have errors; fix them before running checks.', { rules: res.errors });
    if (res.status === 'duplicate') return jsonError(409, `Job #${res.job.id} (${type}) is already ${res.job.status}.`, { job: toJobContract(res.job) });
    return NextResponse.json({ job: toJobContract(res.job) }, { status: 202 });
  } catch (err) {
    console.error('[api/jobs] enqueue failed:', err);
    return jsonError(503, 'Could not queue the job (database unavailable).');
  }
}

/** `status=running,queued` -> ['running', 'queued']; every value must be a job status (one bad value fails the whole query). */
const StatusList = z
  .string()
  .transform((value) => value.split(',').map((s) => s.trim()))
  .pipe(z.array(z.enum(JOB_STATUSES)).min(1));

const ListQuery = z.object({
  status: StatusList.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export function GET(request: Request): Response {
  const refused = rejectCrossSite(request);
  if (refused) return refused;
  const q = ListQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!q.success) return jsonError(400, 'Invalid query: status must be one or more job statuses (comma-separated) and limit 1–200.');
  try {
    const base = getDbHandle().db.select().from(jobs);
    const rows = (q.data.status ? base.where(inArray(jobs.status, q.data.status)) : base).orderBy(desc(jobs.id)).limit(q.data.limit).all();
    return NextResponse.json({ jobs: rows.map(toJobContract), server_now: nowIso() });
  } catch (err) {
    console.error('[api/jobs] list failed:', err);
    return jsonError(503, 'Could not read the jobs (database unavailable).');
  }
}
