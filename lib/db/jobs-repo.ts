import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type { AppDb } from './client';
import { jobs, type JobRow } from './schema/jobs';
import { nowIso } from './time';

export interface EnqueueInput {
  type: string;
  payload?: unknown;
  createdBy?: string;
}

export function enqueueJob(db: AppDb, input: EnqueueInput, now: string = nowIso()): number {
  const row = db
    .insert(jobs)
    .values({ type: input.type, payload: input.payload ?? null, createdBy: input.createdBy ?? null, createdAt: now })
    .returning({ id: jobs.id })
    .get();
  return row.id;
}

export function getJob(db: AppDb, id: number): JobRow | undefined {
  return db.select().from(jobs).where(eq(jobs.id, id)).get();
}

/**
 * The unfinished job (running, else the oldest queued) whose payload names this collection `handle`, or null.
 * A collection page uses it to show the progress of a scan or check that is already under way.
 */
export function findActiveJobId(db: AppDb, handle: string): number | null {
  const row = db
    .select({ id: jobs.id })
    .from(jobs)
    .where(and(inArray(jobs.status, ['running', 'queued']), sql`json_extract(${jobs.payload}, '$.handle') = ${handle}`))
    .orderBy(desc(sql`${jobs.status} = 'running'`), asc(jobs.id))
    .limit(1)
    .get();
  return row?.id ?? null;
}

const running = (id: number) => and(eq(jobs.id, id), eq(jobs.status, 'running'));

/** Returns false when the job is no longer `running` (failed externally, stopped): the caller must abort. */
export function touchHeartbeat(db: AppDb, id: number, now: string = nowIso()): boolean {
  return db.update(jobs).set({ heartbeatAt: now }).where(running(id)).run().changes > 0;
}

export interface Progress {
  current: number;
  total?: number | null;
  message?: string | null;
}

/**
 * Reports progress and counts as a heartbeat (a handler that reports progress is alive even
 * when a long synchronous step starves the heartbeat timer). Returns false when the job is
 * no longer `running`.
 */
export function setProgress(db: AppDb, id: number, p: Progress, now: string = nowIso()): boolean {
  const res = db
    .update(jobs)
    .set({ progressCurrent: p.current, progressTotal: p.total ?? null, progressMessage: p.message ?? null, heartbeatAt: now })
    .where(running(id))
    .run();
  return res.changes > 0;
}

/** Returns false when the job already left `running` (stopped, recovered): never overwrite that. */
export function completeJob(db: AppDb, id: number, result: unknown, now: string = nowIso()): boolean {
  const res = db
    .update(jobs)
    .set({ status: 'done', finishedAt: now, result: result ?? null, error: null })
    .where(running(id))
    .run();
  return res.changes > 0;
}

export function failJob(db: AppDb, id: number, error: string, now: string = nowIso()): boolean {
  const res = db.update(jobs).set({ status: 'failed', finishedAt: now, error }).where(running(id)).run();
  return res.changes > 0;
}

/**
 * Worker startup only, and only after the singleton lock is held: with no other live worker,
 * every job still `running` belongs to a dead process. Never call this from the poll loop,
 * where a "stale-looking" job may be a live one whose heartbeat timer is starved.
 */
export function failRunningJobs(db: AppDb, now: string = nowIso(), reason = 'worker restarted'): number {
  const res = db
    .update(jobs)
    .set({ status: 'failed', finishedAt: now, error: reason })
    .where(eq(jobs.status, 'running'))
    .run();
  return res.changes;
}
