// GET /api/jobs/:id → exactly the `Job` contract of lib/views/types.ts (snake_case, every key present). The UI polls
// it every 2 s (components/jobs/job-progress.tsx). 400 for an id that is not a positive integer, 404 for an unknown job.

import { NextResponse } from 'next/server';
import { getDbHandle } from '@/lib/db/client';
import { getJob } from '@/lib/db/jobs-repo';
import { toJobContract } from '@/lib/jobs/job-contract';
import { jsonError, rejectCrossSite } from '@/lib/jobs/request-guards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const refused = rejectCrossSite(request);
  if (refused) return refused;
  const { id: raw } = await ctx.params;
  if (!/^[1-9]\d{0,15}$/.test(raw) || !Number.isSafeInteger(Number(raw))) return jsonError(400, 'The job id must be a positive integer.');
  try {
    const job = getJob(getDbHandle().db, Number(raw));
    if (!job) return jsonError(404, `Unknown job ${raw}.`);
    return NextResponse.json(toJobContract(job), { headers: { 'cache-control': 'no-store' } });
  } catch (err) {
    console.error('[api/jobs/:id] read failed:', err);
    return jsonError(503, 'Could not read the job (database unavailable).');
  }
}
