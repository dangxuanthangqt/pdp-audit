// The answer of the two image-check job routes, same contract as POST /api/jobs: 202 {job} when queued, 409 {error,
// job} when the same job is already queued or running (the page follows that one).

import { NextResponse } from 'next/server';
import type { DbHandle } from '@/lib/db/client';
import { enqueueUnique } from '@/lib/jobs/enqueue';
import { toJobContract } from '@/lib/jobs/job-contract';
import { jsonError } from '@/lib/jobs/request-guards';
import type { ImageJobType } from './job-payloads';

export function enqueueImageJob(h: DbHandle, type: ImageJobType, payload: unknown): Response {
  const res = enqueueUnique(h, type, payload, { createdBy: 'web' });
  if (res.status === 'rules-invalid') return jsonError(422, 'The rule files have errors; fix them before running checks.', { rules: res.errors });
  if (res.status === 'duplicate') return jsonError(409, `Job #${res.job.id} (${type}) is already ${res.job.status}.`, { job: toJobContract(res.job) });
  return NextResponse.json({ job: toJobContract(res.job) }, { status: 202 });
}
