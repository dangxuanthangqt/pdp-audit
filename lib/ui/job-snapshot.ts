import { z } from 'zod';

export const JOB_STATUSES = ['queued', 'running', 'done', 'failed'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

/** Shape of GET /api/jobs/:id as the UI uses it (mirrors the jobs table columns; extra fields are ignored). */
export const jobSnapshotSchema = z.object({
  id: z.union([z.number(), z.string()]),
  status: z.enum(JOB_STATUSES),
  progressCurrent: z.number().nullish(),
  progressTotal: z.number().nullish(),
  progressMessage: z.string().nullish(),
  error: z.string().nullish(),
});
export type JobSnapshot = z.infer<typeof jobSnapshotSchema>;

export const isTerminal = (status: JobStatus): boolean => status === 'done' || status === 'failed';

export type JobFetcher = (jobId: number | string, signal: AbortSignal) => Promise<JobSnapshot>;

/** Default fetcher: validates the response instead of trusting it. Accepts `{...job}` or `{ job: {...} }`. */
export const fetchJobSnapshot: JobFetcher = async (jobId, signal) => {
  const res = await fetch(`/api/jobs/${encodeURIComponent(String(jobId))}`, { signal, cache: 'no-store' });
  if (!res.ok) throw new Error(`GET /api/jobs/${jobId} trả về ${res.status}`);
  const body: unknown = await res.json();
  const candidate = typeof body === 'object' && body !== null && 'job' in body ? (body as { job: unknown }).job : body;
  return jobSnapshotSchema.parse(candidate);
};
