import { and, eq, isNull, lt, or, sql } from 'drizzle-orm';
import type { AppDb } from './client';
import { jobs, type JobRow } from './schema/jobs';

export const nowIso = (): string => new Date().toISOString();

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

const running = (id: number) => and(eq(jobs.id, id), eq(jobs.status, 'running'));

export function touchHeartbeat(db: AppDb, id: number, now: string = nowIso()): void {
  db.update(jobs).set({ heartbeatAt: now }).where(running(id)).run();
}

export interface Progress {
  current: number;
  total?: number | null;
  message?: string | null;
}

export function setProgress(db: AppDb, id: number, p: Progress): void {
  db.update(jobs)
    .set({ progressCurrent: p.current, progressTotal: p.total ?? null, progressMessage: p.message ?? null })
    .where(running(id))
    .run();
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
 * Startup recovery: a `running` job whose last heartbeat (or start, when it never wrote one)
 * is older than `staleMs` belongs to a dead worker. Returns how many jobs were failed.
 */
export function failStaleJobs(db: AppDb, staleMs: number, now: string = nowIso()): number {
  const cutoff = new Date(Date.parse(now) - staleMs).toISOString();
  const res = db
    .update(jobs)
    .set({ status: 'failed', finishedAt: now, error: 'worker restarted' })
    .where(
      and(
        eq(jobs.status, 'running'),
        or(
          lt(jobs.heartbeatAt, cutoff),
          and(isNull(jobs.heartbeatAt), lt(sql`coalesce(${jobs.startedAt}, ${jobs.createdAt})`, cutoff)),
        ),
      ),
    )
    .run();
  return res.changes;
}
