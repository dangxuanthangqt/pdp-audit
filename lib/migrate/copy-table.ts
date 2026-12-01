// Copies one table of the Python audit.db into the new database, idempotently: a row is inserted when its key is
// new, updated when the values differ, left alone when they are equal (a second run reports 0 inserted, 0 updated).
// Uses the raw connections: a bulk, schema-driven copy of Python's own column names (table and column names come
// from the constant specs in migration-tables.ts, never from input).

import type Database from 'better-sqlite3';
import type { Row, TableSpec } from './migration-tables';

export interface TableCount {
  table: string;
  source: number;
  before: number;
  inserted: number;
  updated: number;
  unchanged: number;
  /** Target row kept: written no earlier than the source row (newer-wins), or its meta freshness stamp is not older. */
  keptNewer: number;
  skipped: number;
  skipReasons: Record<string, number>;
  after: number;
  /** Source columns the new schema does not have. */
  droppedColumns: string[];
  /** The source has no such table (an old Python build). */
  missingInSource: boolean;
}

type Db = Database.Database;
type Param = string | number | bigint | Buffer | null;

const q = (name: string): string => `"${name.replaceAll('"', '""')}"`;
const columnsOf = (db: Db, table: string): string[] =>
  (db.prepare(`SELECT name FROM pragma_table_info(?)`).all(table) as { name: string }[]).map((r) => r.name);
const count = (db: Db, table: string): number => (db.prepare(`SELECT COUNT(*) AS n FROM ${q(table)}`).get() as { n: number }).n;

function toParam(v: unknown): Param {
  if (v === undefined || v === null) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'bigint' || Buffer.isBuffer(v)) return v;
  throw new TypeError(`cannot store a ${typeof v} value`);
}

/** Whether an existing target row (or, for meta, a key whose group the target dates later) is kept instead of the source row. */
function keepTargetRule(src: Db, dst: Db, spec: TableSpec): (cur: Row | undefined, value: (col: string) => Param) => boolean {
  const policy = spec.conflict;
  if (policy.kind === 'newer-wins') {
    return (cur, value) => {
      const target = cur?.[policy.column];
      const source = value(policy.column);
      return cur !== undefined && target !== null && target !== undefined && (source === null || String(target) >= String(source));
    };
  }
  if (policy.kind === 'meta-freshness') {
    const metaOf = (db: Db) => new Map((db.prepare('SELECT key, value FROM meta').all() as { key: string; value: string | null }[]).map((r) => [r.key, r.value]));
    const target = metaOf(dst); // read once, before this copy changes anything
    const source = metaOf(src);
    return (_cur, value) => {
      const stamp = policy.stampOf[String(value('key'))];
      const t = stamp === undefined ? null : target.get(stamp);
      const s = stamp === undefined ? null : source.get(stamp);
      return Boolean(t) && (!s || String(t) >= String(s));
    };
  }
  return () => false;
}

/** Copy `spec.table` from `src` into `dst` (call inside a transaction of `dst`). */
export function copyTable(src: Db, dst: Db, spec: TableSpec): TableCount {
  const srcCols = columnsOf(src, spec.table);
  const out: TableCount = {
    table: spec.table, source: 0, before: count(dst, spec.table), inserted: 0, updated: 0, unchanged: 0, keptNewer: 0,
    skipped: 0, skipReasons: {}, after: 0, droppedColumns: [], missingInSource: srcCols.length === 0,
  };
  if (out.missingInSource) {
    out.after = out.before;
    return out;
  }
  const computed = spec.computed ?? {};
  const cols = [...new Set([...spec.columns, ...Object.keys(computed)])];
  out.droppedColumns = srcCols.filter((c) => !cols.includes(c));
  const keyWhere = spec.key.map((k) => `${q(k)} = ?`).join(' AND ');
  const existing = dst.prepare(`SELECT ${cols.map(q).join(', ')} FROM ${q(spec.table)} WHERE ${keyWhere}`);
  const nonKey = cols.filter((c) => !spec.key.includes(c));
  const sets = [...nonKey.map((c) => `${q(c)} = excluded.${q(c)}`), ...(spec.clearOnOverwrite ?? []).map((c) => `${q(c)} = NULL`)];
  const upsert = dst.prepare(
    `INSERT INTO ${q(spec.table)} (${cols.map(q).join(', ')}) VALUES (${cols.map(() => '?').join(', ')}) ` +
      `ON CONFLICT (${spec.key.map(q).join(', ')}) DO ${sets.length ? `UPDATE SET ${sets.join(', ')}` : 'NOTHING'}`,
  );
  const keepTarget = keepTargetRule(src, dst, spec);
  for (const row of src.prepare(`SELECT * FROM ${q(spec.table)} ORDER BY rowid`).iterate() as Iterable<Row>) {
    out.source++;
    const reason = spec.skip?.(row) ?? null;
    if (reason) {
      out.skipped++;
      out.skipReasons[reason] = (out.skipReasons[reason] ?? 0) + 1;
      continue;
    }
    const values = cols.map((c) => toParam(c in computed ? computed[c]!(row, src) : srcCols.includes(c) ? row[c] : null));
    const cur = existing.get(...spec.key.map((k) => values[cols.indexOf(k)]!)) as Row | undefined;
    if (cur && cols.every((c, i) => cur[c] === values[i])) {
      out.unchanged++;
      continue;
    }
    if (keepTarget(cur, (c) => values[cols.indexOf(c)] ?? null)) {
      out.keptNewer++;
      continue;
    }
    upsert.run(...values);
    if (cur) out.updated++;
    else out.inserted++;
  }
  out.after = count(dst, spec.table);
  return out;
}
