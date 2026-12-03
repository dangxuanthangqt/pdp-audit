// POST /api/jobs/:id/cancel → the cancelled job as the `Job` contract. A waiting job of any type, or a running one of a
// type in CANCELLABLE_RUNNING_TYPES, ends as failed "cancelled"; a running worker stops at its next progress report.
// 400 for an id that is not a positive integer, 404 for an unknown job, 409 for a job that already ended or whose type
// cannot be cancelled while running. No body is read.

import { NextResponse } from 'next/server';
import { getDbHandle } from '@/lib/db/client';
import { CANCELLABLE_RUNNING_TYPES } from '@/lib/jobs/cancellable';
import { cancelJobRow } from '@/lib/jobs/cancel-job';
import { toJobContract } from '@/lib/jobs/job-contract';
import { jsonError, rejectCrossSite } from '@/lib/jobs/request-guards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const refused = rejectCrossSite(request);
  if (refused) return refused;
  const { id: raw } = await ctx.params;
  if (!/^[1-9]\d{0,15}$/.test(raw) || !Number.isSafeInteger(Number(raw))) return jsonError(400, 'The job id must be a positive integer.');
  try {
    const res = cancelJobRow(getDbHandle().db, Number(raw), CANCELLABLE_RUNNING_TYPES);
    if (res.ok) return NextResponse.json(toJobContract(res.job), { headers: { 'cache-control': 'no-store' } });
    if (res.reason === 'not-found') return jsonError(404, `Unknown job ${raw}.`);
    if (res.reason === 'finished') return jsonError(409, 'The job has already finished.');
    return jsonError(409, 'This type of job cannot be cancelled while it is running.');
  } catch (err) {
    console.error('[api/jobs/:id/cancel] cancel failed:', err);
    return jsonError(503, 'Could not cancel the job (database unavailable).');
  }
}
