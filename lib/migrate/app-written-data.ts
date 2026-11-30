// What in the target database the new app wrote itself (user decision 1): migrate-python refuses to write over it
// unless --force. Signs, each one only the app can leave:
//   - jobs: every scan, check, catalog refresh and Odoo load of the app is a job (the migration never writes jobs);
//   - reviews: a row Python does not have, one updated later than Python's copy, or one flagged "rule wrong" (NEW);
//   - sign-offs: a Done Python does not have, or one marked Done / re-opened later than Python's copy.
// Rows that are merely older than Python's (the Python tool moved on since the last migration) are not app data.

import type Database from 'better-sqlite3';

type Db = Database.Database;
const hasTable = (db: Db, table: string): boolean =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(table) !== undefined;
const later = (target: string | null, source: string | null | undefined): boolean => target !== null && (source === undefined || source === null || target > source);

function reviewsMadeInApp(src: Db, dst: Db): number {
  const python = new Map<string, string | null>();
  if (hasTable(src, 'reviews')) {
    for (const r of src.prepare('SELECT product_key AS k, check_item AS i, updated_at AS at FROM reviews').all() as { k: string; i: string; at: string | null }[]) {
      python.set(`${r.k}\u0000${r.i}`, r.at);
    }
  }
  const rows = dst.prepare('SELECT product_key AS k, check_item AS i, updated_at AS at, rule_wrong AS wrong FROM reviews').all() as
    { k: string; i: string; at: string | null; wrong: number }[];
  return rows.filter((r) => {
    const key = `${r.k}\u0000${r.i}`;
    return r.wrong === 1 || !python.has(key) || later(r.at, python.get(key));
  }).length;
}

function signoffsMadeInApp(src: Db, dst: Db): number {
  const python = new Map<string, { done: string | null; reopened: string | null }>();
  if (hasTable(src, 'signoffs')) {
    for (const r of src.prepare('SELECT sku, done_at AS done, reopened_at AS reopened FROM signoffs').all() as { sku: string; done: string | null; reopened: string | null }[]) {
      python.set(r.sku, { done: r.done, reopened: r.reopened });
    }
  }
  const rows = dst.prepare('SELECT sku, done_at AS done, reopened_at AS reopened FROM signoffs').all() as { sku: string; done: string | null; reopened: string | null }[];
  return rows.filter((r) => {
    const p = python.get(r.sku);
    return !p || later(r.done, p.done) || later(r.reopened, p.reopened);
  }).length;
}

/** One line per kind of app data found in `dst` (empty: nothing the app wrote would be overwritten). */
export function appWrittenData(src: Db, dst: Db): string[] {
  const out: string[] = [];
  const jobs = (dst.prepare('SELECT COUNT(*) AS n FROM jobs').get() as { n: number }).n;
  if (jobs) out.push(`${jobs} job(s) run by the new app (scans, checks, catalog / Odoo loads)`);
  const reviews = reviewsMadeInApp(src, dst);
  if (reviews) out.push(`${reviews} review(s) made in the new app (not in Python, newer than Python's, or flagged rule wrong)`);
  const signoffs = signoffsMadeInApp(src, dst);
  if (signoffs) out.push(`${signoffs} Done sign-off(s) made in the new app (not in Python, or newer than Python's)`);
  return out;
}
