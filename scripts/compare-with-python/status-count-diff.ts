// FAIL / MANUAL / NO_REFERENCE per collection in two audit databases (the Python tool's and the app's): the daily check
// of the parallel run. Both use the same tables (`check_results` keyed by handle + check, `collection_products`), so
// one query reads either. Counts are check rows (product x check), Done ignored: a product marked Done in only one
// tool is not a difference, a check whose status differs is.

import type { Database } from 'better-sqlite3';

export const COMPARED_STATUSES = ['FAIL', 'MANUAL', 'NO_REFERENCE'] as const;
/** Results of a product that is in no collection (a season Part B product, a collection removed since). */
export const NO_COLLECTION = '(no collection)';

export interface StatusRow {
  collection: string;
  status: string;
  /** `handle · check_item` */
  key: string;
}

export interface CountCell {
  collection: string;
  status: string;
  python: number;
  app: number;
  /** Check rows in this cell only in the Python database / only in the app database. */
  onlyPython: string[];
  onlyApp: string[];
}

export interface Comparison {
  /** Every (collection, status) with a row on either side, sorted. */
  cells: CountCell[];
  differing: CountCell[];
}

/** One read of the compared rows; the database is only read. */
export function readStatusRows(db: Database): StatusRow[] {
  const marks = COMPARED_STATUSES.map(() => '?').join(', ');
  const sql = `SELECT COALESCE(cp.collection, ?) AS collection, cr.status AS status, cr.handle || ' · ' || cr.check_item AS key
    FROM check_results cr LEFT JOIN collection_products cp ON cp.handle = cr.handle
    WHERE cr.status IN (${marks})`;
  return db.prepare(sql).all(NO_COLLECTION, ...COMPARED_STATUSES) as StatusRow[];
}

function group(rows: StatusRow[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const r of rows) {
    const id = `${r.collection}\t${r.status}`;
    let keys = out.get(id);
    if (!keys) out.set(id, (keys = new Set()));
    keys.add(r.key);
  }
  return out;
}

export function compareStatusCounts(python: StatusRow[], app: StatusRow[]): Comparison {
  const [py, ap] = [group(python), group(app)];
  const ids = [...new Set([...py.keys(), ...ap.keys()])].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const cells = ids.map((id): CountCell => {
    const [collection = '', status = ''] = id.split('\t');
    const [p, a] = [py.get(id) ?? new Set<string>(), ap.get(id) ?? new Set<string>()];
    return {
      collection, status, python: p.size, app: a.size,
      onlyPython: [...p].filter((k) => !a.has(k)).sort(),
      onlyApp: [...a].filter((k) => !p.has(k)).sort(),
    };
  });
  return { cells, differing: cells.filter((c) => c.onlyPython.length > 0 || c.onlyApp.length > 0) };
}

/** Plain-text report: the side-by-side table, then each difference with up to `detail` check rows per side. */
export function formatComparison(c: Comparison, opts: { detail: number }): string {
  const width = Math.max(10, ...c.cells.map((x) => x.collection.length));
  const line = (a: string, b: string, p: string, q: string, d: string) =>
    `${a.padEnd(width)}  ${b.padEnd(12)}  ${p.padStart(6)}  ${q.padStart(6)}  ${d}`;
  const out = [line('collection', 'status', 'Python', 'app', ''), line('-'.repeat(width), '-'.repeat(12), '------', '------', '')];
  for (const x of c.cells) out.push(line(x.collection, x.status, String(x.python), String(x.app), x.python === x.app ? '' : '<- differs'));
  for (const status of COMPARED_STATUSES) {
    const sum = (side: 'python' | 'app') => c.cells.filter((x) => x.status === status).reduce((n, x) => n + x[side], 0);
    out.push(line('TOTAL', status, String(sum('python')), String(sum('app')), ''));
  }
  out.push('', `${c.differing.length} differences (cells where the check rows are not the same).`);
  const list = (label: string, keys: string[]) => {
    if (keys.length === 0) return;
    const more = keys.length > opts.detail ? ` … and ${keys.length - opts.detail} more` : '';
    out.push(`    ${label.padEnd(18)}${keys.slice(0, opts.detail).join(', ')}${more}`);
  };
  for (const x of c.differing) {
    out.push(`  ${x.collection}  ${x.status}: Python ${x.python}, app ${x.app}`);
    list('only in Python:', x.onlyPython);
    list('only in the app:', x.onlyApp);
  }
  return out.join('\n');
}
