// The job status list, in a module with no imports so client code (JobProgress) and the read-model contract can use it
// without pulling drizzle-orm into the browser bundle (lib/db/schema/jobs.ts calls sqliteTable at load time).
// lib/db/schema/jobs.ts keeps its own copy (phase 01); tests/unit/ui/job-snapshot.test.ts fails if the two ever differ.
// Follow-up for the schema owner: import JOB_STATUSES from here in lib/db/schema/jobs.ts so there is one list.

export const JOB_STATUSES = ['queued', 'running', 'done', 'failed'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];
