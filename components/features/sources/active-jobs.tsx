'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { JobProgress } from '@/components/jobs/job-progress';

/**
 * Jobs that were queued or running when the page loaded (started by the CLI, another tab or before a reload): follow
 * them live. A job that ends stays here with its result until closed, although the refreshed page no longer lists it
 * as active.
 */
export function ActiveJobs({ ids }: { ids: readonly number[] }) {
  const router = useRouter();
  const t = useTranslations('sources.activeJobs');
  const [seenIds, setSeenIds] = useState(ids);
  const [shown, setShown] = useState<readonly number[]>(ids);
  if (seenIds !== ids) {
    setSeenIds(ids);
    setShown((prev) => [...prev, ...ids.filter((id) => !prev.includes(id))]);
  }
  if (!shown.length) return null;
  return (
    // Panel look (white card, soft shadow, forest-green title) while keeping its own region name "Job đang chạy hoặc đang chờ".
    <section aria-label={t('region')} className="flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card sm:p-5">
      <h2 className="text-lg font-semibold text-heading">{t('title')}</h2>
      {shown.map((id) => (
        <div key={id} className="flex flex-col gap-1">
          <p className="num text-sm font-medium text-foreground">{t('job', { id: String(id) })}</p>
          <JobProgress jobId={id} onFinish={() => router.refresh()} onDismiss={() => setShown((prev) => prev.filter((x) => x !== id))} />
        </div>
      ))}
    </section>
  );
}
