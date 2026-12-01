'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { JobProgress } from '@/components/jobs/job-progress';
import { fetchJobSnapshot, type JobFetcher, type JobSnapshot } from '@/lib/ui/job-snapshot';

interface ImageJobOptions {
  /** Runs once when the job ends (done or failed), with its final snapshot. */
  onSettled?: (job: JobSnapshot) => void;
  /**
   * The caller shows a failed job's error itself (a refused import lists every problem): the progress panel then
   * says "Thất bại" without repeating the text, so a screen reader hears it once.
   */
  ownsFailure?: boolean;
}

/**
 * The image job a button started: live progress (JobProgress, polled every 2 s, `aria-live` status), then the finished
 * snapshot in `settled` so the page can show the result or the error in its own words. `running` is true until the
 * job ends, so the starter can refuse a second click.
 */
export function useImageJob({ onSettled, ownsFailure = false }: ImageJobOptions = {}): {
  running: boolean;
  follow: (id: number) => void;
  /** Forget the finished job: its progress panel and result go away (the starter chose something else). */
  reset: () => void;
  settled: JobSnapshot | null;
  panel: ReactNode;
} {
  const [job, setJob] = useState<{ id: number; settled: JobSnapshot | null } | null>(null);
  const latest = useRef(onSettled);
  useEffect(() => {
    latest.current = onSettled;
  });
  const real = useRef<JobSnapshot | null>(null);
  // Stable: JobProgress restarts its polling whenever `fetchJob` changes.
  const fetchJob = useCallback<JobFetcher>(async (id, signal) => {
    const snapshot = await fetchJobSnapshot(id, signal);
    real.current = snapshot;
    return ownsFailure && snapshot.status === 'failed' ? { ...snapshot, error: null } : snapshot;
  }, [ownsFailure]);
  const finish = useCallback((shown: JobSnapshot) => {
    const snapshot = real.current ?? shown; // the one with the error, when the panel was given none
    setJob((j) => (j ? { ...j, settled: snapshot } : j));
    latest.current?.(snapshot);
  }, []);
  return {
    running: job !== null && job.settled === null,
    follow: (id) => setJob({ id, settled: null }),
    reset: () => setJob(null),
    settled: job?.settled ?? null,
    panel: job ? <JobProgress key={job.id} jobId={job.id} fetchJob={fetchJob} onFinish={finish} onDismiss={() => setJob(null)} /> : null,
  };
}
