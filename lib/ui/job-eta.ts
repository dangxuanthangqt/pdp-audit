// Speed and time left of a running job, from what the jobs table already stores. Pure: the caller passes "now".
// Every function answers null while there is not enough to say (nothing done yet, no total, no start time).

export interface JobTiming {
  /** Local naive timestamp (lib/db/time.ts) or null while the job is still queued. */
  started_at: string | null;
  progress_current: number;
  progress_total: number | null;
}

/** Whole seconds since `startedAt` (never negative); null when there is no readable start time. */
export function elapsedSeconds(startedAt: string | null, nowMs: number): number | null {
  if (!startedAt) return null;
  const started = new Date(startedAt).getTime();
  if (!Number.isFinite(started)) return null;
  return Math.max(0, Math.round((nowMs - started) / 1000));
}

/** Items per minute since the start; null until something was done and some time has passed. */
export function speedPerMin(job: JobTiming, nowMs: number): number | null {
  const elapsed = elapsedSeconds(job.started_at, nowMs);
  if (elapsed === null || elapsed <= 0 || job.progress_current <= 0) return null;
  return (job.progress_current * 60) / elapsed;
}

/** Seconds left at the speed so far; 0 when the total is reached; null when it cannot be estimated. */
export function etaSeconds(job: JobTiming, nowMs: number): number | null {
  const total = job.progress_total;
  if (total === null || total <= 0) return null;
  const speed = speedPerMin(job, nowMs);
  if (speed === null) return null;
  if (job.progress_current >= total) return 0;
  return Math.round(((total - job.progress_current) * 60) / speed);
}

/**
 * "Now" in the time frame `started_at` is written in. started_at is the server's local naive time (lib/db/time.ts, PDP_TIMEZONE),
 * so comparing it with the browser clock is wrong by hours when the two zones differ. The jobs list answers `server_now` in the
 * same format; the difference between two naive strings parsed the same way is zone-free, and the time since the answer arrived
 * (`receivedAtMs` on the browser clock) is added on top. No usable `server_now` (an old server): the browser clock.
 */
export function serverFrameNowMs(serverNow: string | null | undefined, receivedAtMs: number, clientNowMs: number = Date.now()): number {
  const server = serverNow ? new Date(serverNow).getTime() : Number.NaN;
  return Number.isFinite(server) ? server + Math.max(0, clientNowMs - receivedAtMs) : clientNowMs;
}
