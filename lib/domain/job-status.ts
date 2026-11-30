// The job status list, in a module with no imports so client code (JobProgress) and the read-model contract can use it
// without pulling drizzle-orm into the browser bundle (lib/db/schema/jobs.ts calls sqliteTable at load time).
// lib/db/schema/jobs.ts imports (and re-exports) this list, so there is one source. The CHECK constraint in that schema
// spells the values out in SQL; tests/unit/ui/job-snapshot.test.ts fails if it ever differs from this list.

export const JOB_STATUSES = ['queued', 'running', 'done', 'failed'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];
