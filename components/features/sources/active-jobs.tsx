'use client';

import { useRouter } from 'next/navigation';
import { JobProgress } from '@/components/jobs/job-progress';

/** Jobs that were queued or running when the page loaded (started by the CLI, another tab or before a reload): follow them live. */
export function ActiveJobs({ ids }: { ids: readonly number[] }) {
  const router = useRouter();
  if (!ids.length) return null;
  return (
    <section aria-label="Job đang chạy" className="flex flex-col gap-3 rounded-card border border-border bg-card p-4">
      <h2 className="font-heading text-lg font-semibold text-foreground">Đang chạy</h2>
      {ids.map((id) => (
        <div key={id} className="flex flex-col gap-1">
          <p className="text-xs font-semibold text-foreground">Job #{id}</p>
          <JobProgress jobId={id} onFinish={() => router.refresh()} />
        </div>
      ))}
    </section>
  );
}
