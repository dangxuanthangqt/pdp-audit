'use client';

import { useTranslations } from 'next-intl';
import { formatInteger } from '@/i18n/format-integer';
import { GlobalJobRow } from './global-job-row';
import { useActiveJobs, type StripJob } from './use-active-jobs';

/** Rows drawn before the rest collapse into "+N more queued". */
const MAX_ROWS = 3;

/**
 * A strip above the page content, on every page: each running job with its count, run time and time left, each queued job
 * marked as waiting, each cancelled job that is still stopping marked "Đang dừng…". Clicking a row opens its collection (or
 * the jobs page); each row has its cancel button. Nothing is drawn when no job is unfinished.
 */
export function GlobalJobStrip() {
  const t = useTranslations('common.job');
  const { jobs, stopping, nowMs, markStopping } = useActiveJobs();
  const rows = [...stopping, ...jobs];
  if (rows.length === 0) return null;

  const shown = rows.slice(0, MAX_ROWS);
  const hidden = rows.length - shown.length;
  // Only a running job needs "stopping": a queued one is gone from the database (and the next read) at once.
  const onCancelled = (job: StripJob) => {
    if (job.status === 'running') markStopping(job);
  };

  return (
    <section aria-label={t('strip.region')} className="flex flex-col gap-3 rounded-card bg-surface px-4 py-3.5 shadow-card sm:px-5">
      <ul className="flex flex-col gap-3">
        {shown.map((job) => (
          <GlobalJobRow key={job.id} job={job} nowMs={nowMs} stopping={stopping.includes(job)} onCancelled={onCancelled} />
        ))}
      </ul>
      {hidden > 0 ? <p className="text-sm text-muted-foreground">{t('strip.moreQueued', { n: hidden, shown: formatInteger(hidden) })}</p> : null}
    </section>
  );
}
