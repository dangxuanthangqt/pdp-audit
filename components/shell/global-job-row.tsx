'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { durationParts } from '@/components/features/shared/format';
import { JobDetailLine } from '@/components/jobs/job-detail-line';
import { formatInteger } from '@/i18n/format-integer';
import { elapsedSeconds, etaSeconds, speedPerMin } from '@/lib/ui/job-eta';
import { handleOf, jobTypeKey } from '@/lib/ui/job-display';
import { CancelJobButton } from './cancel-job-button';
import type { StripJob } from './use-active-jobs';

interface GlobalJobRowProps {
  job: StripJob;
  nowMs: number;
  /** A cancelled running job whose worker may not have stopped yet: "Đang dừng…", no progress, no button. */
  stopping: boolean;
  onCancelled: (job: StripJob) => void;
}

/** One job of the global strip: name, count, run time and time left (a link to its collection), the cancel button, the progress bar. */
export function GlobalJobRow({ job, nowMs, stopping, onCancelled }: GlobalJobRowProps) {
  const t = useTranslations('common.job');
  const tDuration = useTranslations('sources.duration');
  const duration = (seconds: number) => {
    const { unit, values } = durationParts(seconds);
    return tDuration(unit, values);
  };
  const handle = handleOf(job.payload);
  const key = jobTypeKey(job.type);
  const total = job.progress_total;
  const running = job.status === 'running' && !stopping;
  const determinate = running && total !== null && total > 0;
  const status = stopping ? t('stopping') : t(`status.${job.status}`);
  const text = determinate ? t('progressText', { status, current: formatInteger(job.progress_current), total: formatInteger(total) }) : status;
  const elapsed = running ? elapsedSeconds(job.started_at, nowMs) : null;
  const eta = running ? etaSeconds(job, nowMs) : null;

  return (
    <li className="flex flex-col gap-2">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
        <Link
          href={handle ? `/collections/${encodeURIComponent(handle)}` : '/sources'}
          className="col-start-1 row-start-1 flex min-w-0 rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <span className="flex min-w-0 items-center gap-2 font-medium text-heading">
            <span aria-hidden="true" className={`size-2 shrink-0 rounded-full bg-primary ${running ? 'dash-job-dot' : 'opacity-40'}`} />
            <span>{key ? t(`type.${key}`) : job.type}</span>
            {handle ? <span className="font-normal wrap-anywhere text-muted-foreground">{handle}</span> : null}
          </span>
        </Link>
        {/* Count, run time and time left have their own line across the whole row, outside the link: next to the name and the cancel
            button they wrapped and unwrapped as the digits grew, and the strip changed height with them. Each item stays on one line;
            from sm all three fit one line, under sm three lines are reserved (each item on its own line at worst). */}
        <span className="num col-span-2 row-start-2 flex min-h-15 flex-wrap content-start gap-x-4 text-sm whitespace-nowrap sm:min-h-5 sm:flex-nowrap">
          <span className="text-heading">{text}</span>
          {elapsed !== null ? <span className="text-muted-foreground">{t('strip.elapsed', { duration: duration(elapsed) })}</span> : null}
          {eta !== null ? <span className="text-muted-foreground">{t('strip.eta', { duration: duration(eta) })}</span> : null}
        </span>
        {stopping ? null : <CancelJobButton job={job} onCancelled={onCancelled} className="col-start-2 row-start-1 shrink-0" />}
      </div>
      {/* Every row has the same two blocks whatever its state (queued, stopping, running with or without a total): the strip sat above
          the page and grew 60 → 108 → 124 px as the job went on, pushing the whole page down in steps. */}
      {running ? <JobDetailLine message={job.progress_message} speed={speedPerMin(job, nowMs)} /> : <div aria-hidden="true" className="min-h-10" />}
      {determinate ? (
        <div
          role="progressbar"
          aria-label={t('progressLabel', { id: String(job.id) })}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={Math.min(job.progress_current, total)}
          aria-valuetext={text}
          className="h-2 overflow-hidden rounded-full bg-item-hover"
        >
          <div
            className="dash-job-fill h-full rounded-full bg-linear-to-r from-primary to-accent-to transition-[width] duration-500"
            style={{ width: `${Math.min(100, Math.round((job.progress_current / total) * 100))}%` }}
          />
        </div>
      ) : (
        <div aria-hidden="true" className="h-2 rounded-full bg-item-hover" />
      )}
    </li>
  );
}
