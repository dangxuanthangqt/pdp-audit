// A `jobs` row on the wire: exactly the `Job` contract of lib/views/types.ts (snake_case column names, no key mapping,
// every key present). Parsed through the contract schema, so a drift between the table and the contract fails loudly
// here instead of in the UI.

import type { JobRow } from '@/lib/db/schema/jobs';
import { Job } from '@/lib/views/types';

export function toJobContract(row: JobRow): Job {
  return Job.parse({
    id: row.id, type: row.type, status: row.status, payload: row.payload ?? null,
    progress_current: row.progressCurrent, progress_total: row.progressTotal, progress_message: row.progressMessage,
    created_at: row.createdAt, started_at: row.startedAt, heartbeat_at: row.heartbeatAt, finished_at: row.finishedAt,
    error: row.error, result: row.result ?? null,
  });
}
