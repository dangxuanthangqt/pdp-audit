import type { JobStatus } from '@/lib/domain/job-status';
import type { z } from 'zod';
import { Job } from '@/lib/views/types';
import { clientError } from './client-error';

export type { JobStatus };

/**
 * What the UI reads of a job: a pick of the `Job` contract (snake_case, see lib/views/types.ts). Extra columns are ignored.
 * `result` (the finished job's JSON, shown through lib/ui/job-result.ts) may be absent.
 */
export const jobSnapshotSchema = Job.pick({
  id: true, status: true, progress_current: true, progress_total: true, progress_message: true, error: true,
}).extend({ result: Job.shape.result.optional() });
export type JobSnapshot = z.infer<typeof jobSnapshotSchema>;

export const isTerminal = (status: JobStatus): boolean => status === 'done' || status === 'failed';

export type JobFetcher = (jobId: number | string, signal: AbortSignal) => Promise<JobSnapshot>;

/**
 * Default fetcher: validates the response instead of trusting it. Accepts `{...job}` or `{ job: {...} }`. Rejects with a
 * ClientError (`jobHttpStatus`, `jobBadShape`) that components translate.
 */
export const fetchJobSnapshot: JobFetcher = async (jobId, signal) => {
  const res = await fetch(`/api/jobs/${encodeURIComponent(String(jobId))}`, { signal, cache: 'no-store' });
  if (!res.ok) throw clientError('jobHttpStatus', { jobId: String(jobId), status: String(res.status) });
  const body: unknown = await res.json();
  const candidate = typeof body === 'object' && body !== null && 'job' in body ? (body as { job: unknown }).job : body;
  const parsed = jobSnapshotSchema.safeParse(candidate);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw clientError('jobBadShape', { jobId: String(jobId), path: issue?.path.join('.') ?? '', issue: issue?.message ?? '' });
  }
  return parsed.data;
};
