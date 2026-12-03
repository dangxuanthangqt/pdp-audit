// What must hold in the database after a scan, whatever the site returned (so no price or title is compared, only
// structure). Queries run on the run's database copy; used by the scan spec and the later real-data specs.

import { STATUSES } from '@/lib/checks/model';
import { queryAll, queryOne } from '../../e2e/support/test-database';

export interface Member {
  handle: string;
  sku: string | null;
}

/** The products stored for a collection after a scan, in grid order. */
export const membersOf = (collection: string): Member[] =>
  queryAll<Member>(
    `SELECT cp.handle AS handle, p.sku AS sku FROM collection_products cp LEFT JOIN products p ON p.handle = cp.handle
     WHERE cp.collection = ? ORDER BY cp.position`,
    collection,
  );

export const lastScannedAt = (collection: string): string | null =>
  queryOne<{ at: string | null }>('SELECT last_scanned_at AS at FROM collections WHERE handle = ?', collection)?.at ?? null;

/** Product keys (sku, else handle) that are Done and not re-opened: a scan leaves their results alone. */
const doneKeys = (): Set<string> =>
  new Set(queryAll<{ sku: string }>('SELECT sku FROM signoffs WHERE done_at IS NOT NULL AND reopened_at IS NULL').map((r) => r.sku));

/**
 * Problems found in the stored results of a collection after a scan that started at `startedAt`; an empty list is a pass.
 * Every member that is not Done has at least one result checked since the scan began, and every status is a known one.
 */
export function scanResultProblems(collection: string, startedAt: string): string[] {
  const problems: string[] = [];
  const done = doneKeys();
  const known = new Set<string>(STATUSES);
  for (const m of membersOf(collection)) {
    if (done.has(m.sku || m.handle)) continue;
    const rows = queryAll<{ status: string; checked_at: string | null }>('SELECT status, checked_at FROM check_results WHERE handle = ?', m.handle);
    if (!rows.some((r) => r.checked_at !== null && r.checked_at >= startedAt)) problems.push(`${m.handle}: no result checked since ${startedAt}`);
    for (const r of rows) if (!known.has(r.status)) problems.push(`${m.handle}: unknown status "${r.status}"`);
  }
  return problems;
}
