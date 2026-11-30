import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { JOB_STATUSES } from '../../domain/job-status';

// One status list for the schema, the read-model contract and the UI (lib/domain/job-status.ts has no imports, so client code can use it).
export { JOB_STATUSES, type JobStatus } from '../../domain/job-status';

// Queue and history in one table. Backend inserts; the worker claims and updates.
export const jobs = sqliteTable(
  'jobs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    type: text('type').notNull(),
    status: text('status', { enum: JOB_STATUSES }).notNull().default('queued'),
    payload: text('payload', { mode: 'json' }).$type<unknown>(),
    progressCurrent: integer('progress_current').notNull().default(0),
    progressTotal: integer('progress_total'),
    progressMessage: text('progress_message'),
    createdBy: text('created_by'),
    createdAt: text('created_at').notNull(),
    startedAt: text('started_at'),
    heartbeatAt: text('heartbeat_at'),
    finishedAt: text('finished_at'),
    error: text('error'),
    result: text('result', { mode: 'json' }).$type<unknown>(),
  },
  (t) => [
    index('ix_jobs_status').on(t.status),
    check('ck_jobs_status', sql`${t.status} in ('queued', 'running', 'done', 'failed')`),
  ],
);

export type JobRow = typeof jobs.$inferSelect;
export type NewJob = typeof jobs.$inferInsert;
