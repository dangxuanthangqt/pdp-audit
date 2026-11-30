'use client';

import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { JobProgress } from './job-progress';

/**
 * The job a button or form started: its live progress, then its result until the user closes the panel (or starts
 * another job). `running` is true only while the job is unfinished, so the starter can refuse a second click. The page
 * is refreshed when the job ends; `onFinished` runs then too.
 */
export function useFollowedJob(onFinished?: () => void): { running: boolean; follow: (id: number) => void; panel: ReactNode } {
  const router = useRouter();
  const [job, setJob] = useState<{ id: number; finished: boolean } | null>(null);
  const panel = job ? (
    <JobProgress
      key={job.id}
      jobId={job.id}
      onFinish={() => {
        setJob((j) => (j ? { ...j, finished: true } : j));
        onFinished?.();
        router.refresh();
      }}
      onDismiss={() => setJob(null)}
    />
  ) : null;
  return { running: job !== null && !job.finished, follow: (id) => setJob({ id, finished: false }), panel };
}
