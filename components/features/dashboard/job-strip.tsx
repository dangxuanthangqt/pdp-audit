'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { formatInteger } from '@/i18n/format-integer';
import { fetchJobSnapshot, isTerminal, jobSnapshotSchema, type JobSnapshot } from '@/lib/ui/job-snapshot';

const POLL_MS = 2000;
/** Consecutive failed reads (job row gone, API down) after which the strip gives up instead of showing a stale run. */
const MAX_FAILURES = 5;

/** The newest RUNNING job (a queued job is not shown: a stale queue entry would otherwise stay on the page forever). */
async function findRunningJob(signal: AbortSignal): Promise<JobSnapshot | null> {
  const res = await fetch('/api/jobs?status=running&limit=1', {
    signal,
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const body: unknown = await res.json();
  const first = typeof body === 'object' && body !== null && 'jobs' in body && Array.isArray(body.jobs) ? body.jobs[0] : undefined;
  const parsed = jobSnapshotSchema.safeParse(first);
  return parsed.success && parsed.data.status === 'running' ? parsed.data : null;
}

/**
 * Mock "job strip": while a background job runs, a thin card at the top of the dashboard with a pulsing dot and a shimmering
 * progress bar. Read-only (GET only); it follows the job every 2 s and refreshes the page when the job ends, then hides.
 * Nothing is drawn when no job runs or the jobs API cannot be read (the job pages report that themselves).
 */
export function JobStrip() {
  const router = useRouter();
  const t = useTranslations('common.job');
  const [job, setJob] = useState<JobSnapshot | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;

    async function follow(id: number) {
      try {
        const snap = await fetchJobSnapshot(id, controller.signal);
        if (controller.signal.aborted) return;
        if (isTerminal(snap.status)) {
          setJob(null);
          router.refresh();
          return;
        }
        failures = 0;
        setJob(snap);
      } catch {
        if (controller.signal.aborted) return;
        failures += 1;
        if (failures >= MAX_FAILURES) {
          setJob(null);
          return;
        }
      }
      timer = setTimeout(() => void follow(id), POLL_MS);
    }

    findRunningJob(controller.signal)
      .then((running) => {
        if (!running || controller.signal.aborted) return;
        setJob(running);
        timer = setTimeout(() => void follow(running.id), POLL_MS);
      })
      .catch(() => undefined);

    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [router]);

  if (!job) return null;
  const total = job.progress_total;
  const determinate = total !== null && total > 0;
  const percent = determinate ? Math.min(100, Math.round((job.progress_current / total) * 100)) : null;
  const running = t('status.running');
  const text = determinate ? t('progressText', { status: running, current: formatInteger(job.progress_current), total: formatInteger(total) }) : running;

  return (
    <div className="dash-enter dash-i-1 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card bg-surface px-4 py-3.5 shadow-card sm:px-5">
      {/* No live region here: the text changes every poll; the progressbar below carries the value for assistive tech. */}
      <p className="flex min-w-0 items-center gap-2 font-medium text-heading">
        <span aria-hidden="true" className="dash-job-dot size-2 shrink-0 rounded-full bg-primary" />
        <span className="num">{text}</span>
      </p>
      <div
        role="progressbar"
        aria-label={t('progressLabel', { id: String(job.id) })}
        aria-valuemin={0}
        aria-valuemax={determinate ? total : undefined}
        aria-valuenow={determinate ? job.progress_current : undefined}
        aria-valuetext={text}
        className="h-2 min-w-40 flex-[1_1_14rem] overflow-hidden rounded-full bg-item-hover"
      >
        <div
          className="dash-job-fill h-full rounded-full bg-linear-to-r from-primary to-accent-to transition-[width] duration-500"
          style={{ width: `${percent ?? 100}%` }}
        />
      </div>
      {job.progress_message ? <p className="min-w-0 basis-full text-sm wrap-anywhere text-muted-foreground">{job.progress_message}</p> : null}
    </div>
  );
}
