'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { serverFrameNowMs } from '@/lib/ui/job-eta';
import { ACTIVE_JOBS_LIMIT, JOBS_CHANGED_EVENT } from '@/lib/ui/jobs-ahead';
import { Job } from '@/lib/views/types';

/** Re-read after this many ms while a job is unfinished. */
export const POLL_BUSY_MS = 2000;
/** Re-read after this many ms while there is none (a new job also triggers a read at once, JOBS_CHANGED_EVENT). */
export const POLL_IDLE_MS = 10_000;
/** Consecutive failed reads after which the strip hides instead of showing a stale run (it keeps polling, so it comes back). */
const MAX_FAILURES = 5;

/** What the strip reads of a job. */
export const StripJob = Job.pick({ id: true, type: true, status: true, payload: true, progress_current: true, progress_total: true, progress_message: true, started_at: true });
export type StripJob = z.infer<typeof StripJob>;
const ListBody = z.object({ jobs: z.array(StripJob), server_now: z.string().optional() });

export interface Active {
  jobs: StripJob[];
  /** "Now" in the time frame of started_at (the server's), taken when the read arrived: elapsed time, speed and ETA move with each poll. */
  nowMs: number;
}

async function fetchActiveJobs(signal: AbortSignal): Promise<Active> {
  // Newest first and capped: the oldest (the running one) is cut off only with more than ACTIVE_JOBS_LIMIT unfinished jobs.
  const res = await fetch(`/api/jobs?status=running,queued&limit=${ACTIVE_JOBS_LIMIT}`, { signal, cache: 'no-store' });
  if (!res.ok) throw new Error(`jobs list answered ${res.status}`);
  const body = ListBody.parse(await res.json());
  return { jobs: body.jobs, nowMs: serverFrameNowMs(body.server_now, Date.now()) };
}

/** Running first, then queued in the order they were queued. */
const inRunOrder = (jobs: StripJob[]): StripJob[] =>
  [...jobs].sort((a, b) => Number(b.status === 'running') - Number(a.status === 'running') || a.id - b.id);

/**
 * Running and queued jobs, read from the jobs API (the database is the truth, so a reload or another page sees the same): every
 * 2 s while a job is unfinished, every 10 s while there is none, not at all while the tab is hidden (a read runs as soon as it
 * is visible again). One failed read keeps the last list; after MAX_FAILURES in a row the list empties. When a job that was
 * running leaves the list, the page behind the strip is refreshed once (the data it shows has changed).
 */
export function useActiveJobs(): Active {
  const router = useRouter();
  const [active, setActive] = useState<Active>({ jobs: [], nowMs: 0 });

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let busy = false;
    let failures = 0;
    let anyJob = false;
    let runningIds = new Set<number>();

    const schedule = () => {
      if (controller.signal.aborted) return;
      timer = setTimeout(() => void tick(), anyJob ? POLL_BUSY_MS : POLL_IDLE_MS);
    };

    async function tick() {
      if (timer) clearTimeout(timer);
      if (document.hidden || busy) return; // paused: the visibilitychange listener (or the read in flight) carries on
      busy = true;
      try {
        const read = await fetchActiveJobs(controller.signal);
        if (controller.signal.aborted) return;
        failures = 0;
        anyJob = read.jobs.length > 0;
        const stillRunning = new Set(read.jobs.filter((j) => j.status === 'running').map((j) => j.id));
        const ended = [...runningIds].some((id) => !stillRunning.has(id));
        runningIds = stillRunning;
        setActive({ jobs: inRunOrder(read.jobs), nowMs: read.nowMs });
        if (ended) router.refresh();
      } catch {
        if (controller.signal.aborted) return;
        failures += 1;
        if (failures >= MAX_FAILURES) {
          runningIds = new Set();
          anyJob = false;
          setActive((a) => (a.jobs.length ? { jobs: [], nowMs: a.nowMs } : a));
        }
      } finally {
        busy = false;
      }
      schedule();
    }

    const wake = () => {
      if (!document.hidden) void tick();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener(JOBS_CHANGED_EVENT, wake);
    void tick();
    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener(JOBS_CHANGED_EVENT, wake);
    };
  }, [router]);

  return active;
}
