// No runtime imports on purpose: the concurrency test loads this file straight into
// worker threads (Node strips the types), so it must not pull in the app's module graph.
import type { Database } from 'better-sqlite3';

/**
 * Atomically move the oldest queued job to `running`. Only one job runs at a time
 * (NOT EXISTS), and the single UPDATE ... RETURNING is atomic under SQLite's write
 * lock, so two workers can never receive the same job. Raw SQL is intentional: the
 * subquery pair is not expressible with the Drizzle builder.
 */
const CLAIM_SQL = `
UPDATE jobs SET status = 'running', started_at = @now, heartbeat_at = @now
WHERE id = (SELECT id FROM jobs WHERE status = 'queued' ORDER BY id LIMIT 1)
  AND NOT EXISTS (SELECT 1 FROM jobs WHERE status = 'running')
RETURNING id`;

export function claimNextJob(sqlite: Database, now: string): number | null {
  const row = sqlite.prepare(CLAIM_SQL).get({ now }) as { id: number } | undefined;
  return row?.id ?? null;
}
