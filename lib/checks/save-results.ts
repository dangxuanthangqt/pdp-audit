// Stores check results (Python `runner.save_results`): for one handle, delete the given check items and insert the
// new rows, keyed by (handle, check_item). basis/detail are stored as Python `json.dumps(x, ensure_ascii=False)`
// text so rows written by the port read the same as rows the Python tool wrote. The only lib/checks module that
// touches the database.

import { and, eq, inArray, sql } from 'drizzle-orm';
import type { CheckResult } from '@/lib/checks/model';
import type { AppDb, DbHandle } from '@/lib/db/client';
import { checkResults } from '@/lib/db/schema/results';
import { nowIso } from '@/lib/db/time';
import { pyJsonDumps } from '@/lib/py-compat/json-dumps';

const pyJsonText = (v: unknown) => sql`${pyJsonDumps(v, { ensureAscii: false })}`;

type Writer = Pick<AppDb, 'insert' | 'delete'>;

function replaceRows(db: Writer, handle: string, items: readonly string[], results: readonly CheckResult[], now: string): void {
  if (items.length) db.delete(checkResults).where(and(eq(checkResults.handle, handle), inArray(checkResults.checkItem, [...items]))).run();
  if (!results.length) return;
  db.insert(checkResults).values(results.map((r) => ({
    handle, checkItem: r.check_item, siteValue: r.site_value, ruleText: r.rule_text, status: r.status, reason: r.reason,
    basis: pyJsonText(r.basis), detail: pyJsonText(r.detail), checkedAt: now,
  }))).run();
}

/** Replace `items` of one handle with `results` (one transaction). */
export function saveResults(h: DbHandle, handle: string, items: readonly string[], results: readonly CheckResult[]): void {
  const now = nowIso();
  h.db.transaction((tx) => replaceRows(tx, handle, items, results, now));
}

/** `run_*_checks` storing: every product of one area in a single transaction, like Python's `with conn:`. */
export function saveAreaResults(
  h: DbHandle, items: readonly string[], rows: Iterable<readonly [{ handle: string }, readonly CheckResult[]]>,
): void {
  const now = nowIso();
  h.db.transaction((tx) => {
    for (const [p, results] of rows) replaceRows(tx, p.handle, items, results, now);
  });
}
