// The unfinished jobs, read once for the "other jobs are ahead" warning (the global strip polls them itself).

import { z } from 'zod';
import { serverFrameNowMs } from '@/lib/ui/job-eta';
import { ACTIVE_JOBS_LIMIT, type ActiveJob } from '@/lib/ui/jobs-ahead';
import { Job } from '@/lib/views/types';
import { API, apiGet } from './api-client';

const ActiveJobList = z.object({
  jobs: z.array(Job.pick({ id: true, type: true, status: true, payload: true, progress_current: true, progress_total: true, started_at: true })),
  /** The server clock in the format of started_at; absent from an older server. */
  server_now: z.string().optional(),
});

export interface ActiveJobsRead {
  jobs: ActiveJob[];
  /** "Now" in the time frame of `started_at` (lib/ui/job-eta.ts serverFrameNowMs), for elapsed time, speed and ETA. */
  nowMs: number;
}

/**
 * Running and queued jobs, newest first, at most ACTIVE_JOBS_LIMIT (so the oldest, the running one, is cut off only past that many
 * unfinished jobs). Any failure answers no jobs: the warning must never block the user.
 */
export async function listActiveJobs(): Promise<ActiveJobsRead> {
  try {
    const parsed = ActiveJobList.safeParse(await apiGet(`${API.jobs}?status=running,queued&limit=${ACTIVE_JOBS_LIMIT}`));
    const receivedAt = Date.now();
    return parsed.success ? { jobs: parsed.data.jobs, nowMs: serverFrameNowMs(parsed.data.server_now, receivedAt) } : { jobs: [], nowMs: receivedAt };
  } catch {
    return { jobs: [], nowMs: Date.now() };
  }
}
