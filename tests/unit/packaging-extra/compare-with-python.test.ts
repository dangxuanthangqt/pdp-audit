// scripts/compare-with-python.ts (phase 10 parallel run): FAIL / MANUAL / NO_REFERENCE counts per collection of the
// Python audit.db and the app database, side by side, both opened read-only; exit 1 on any difference.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterAll, describe, expect, it } from 'vitest';
import { migrateFromPython } from '@/lib/migrate/run-migration';
import { compareStatusCounts, formatComparison, readStatusRows } from '@/scripts/compare-with-python/status-count-diff';
import { makePythonAuditDb } from '../migrate-extra/python-audit-db';

const sha = (f: string) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const readonly = (f: string) => new Database(f, { readonly: true, fileMustExist: true });
const compareFiles = (py: string, app: string) => {
  const [a, b] = [readonly(py), readonly(app)];
  try {
    return compareStatusCounts(readStatusRows(a), readStatusRows(b));
  } finally {
    a.close();
    b.close();
  }
};
const runCli = (...args: string[]) =>
  spawnSync(process.execPath, ['--import', 'tsx', path.join(process.cwd(), 'scripts', 'compare-with-python.ts'), ...args], { encoding: 'utf8' });

describe('compare FAIL / MANUAL / NO_REFERENCE per collection', () => {
  const py = makePythonAuditDb(`
    INSERT INTO collection_products VALUES ('funny', 'moose', 0, 'both');
    INSERT INTO check_results VALUES ('tree', 'name_spelling', '', '', 'MANUAL', '', '[]', '{}', '2026-11-12T10:00:00'),
      ('plain', 'price', '', '', 'NO_REFERENCE', '', '[]', '{}', '2026-11-12T10:00:00');`);
  const app = path.join(py.dir, 'app', 'pdp-audit.db');
  afterAll(() => py.cleanup());

  it('a freshly migrated app database has the same counts (0 differences); both files are left untouched', () => {
    migrateFromPython({ from: py.file, to: app, httpCache: false });
    const before = [sha(py.file), sha(app)];
    const c = compareFiles(py.file, app);
    expect(c.differing).toEqual([]);
    expect(c.cells.map((x) => [x.collection, x.status, x.python, x.app])).toEqual([
      ['(no collection)', 'NO_REFERENCE', 1, 1],
      ['funny', 'FAIL', 1, 1],
      ['xmas', 'FAIL', 1, 1],
      ['xmas', 'MANUAL', 1, 1],
    ]);
    expect(formatComparison(c, { detail: 5 })).toMatch(/0 differences/);
    expect([sha(py.file), sha(app)]).toEqual(before);
  });

  it('a status changed in the app shows in both cells, with the product and check named', () => {
    const w = new Database(app);
    w.prepare("UPDATE check_results SET status = 'MANUAL' WHERE handle = 'moose' AND check_item = 'price'").run();
    w.close();
    const c = compareFiles(py.file, app);
    expect(c.differing.map((x) => [x.collection, x.status, x.python, x.app, x.onlyPython, x.onlyApp])).toEqual([
      ['funny', 'FAIL', 1, 0, ['moose · price'], []],
      ['funny', 'MANUAL', 0, 1, [], ['moose · price']],
      ['xmas', 'FAIL', 1, 0, ['moose · price'], []],
      ['xmas', 'MANUAL', 1, 2, [], ['moose · price']],
    ]);
    const text = formatComparison(c, { detail: 5 });
    expect(text).toMatch(/4 differences/);
    expect(text).toMatch(/xmas\s+MANUAL: Python 1, app 2\n\s+only in the app: +moose · price/);
  });

  it('the command exits 1 on a difference, 0 when equal, 2 when a file is missing', () => {
    const diff = runCli('--python', py.file, '--app', app);
    expect([diff.status, diff.stdout]).toEqual([1, expect.stringMatching(/4 differences/)]);
    expect(runCli('--python', py.file, '--app', py.file).status).toBe(0);
    const missing = runCli('--python', path.join(py.dir, 'nope.db'), '--app', app);
    expect([missing.status, missing.stderr]).toEqual([2, expect.stringMatching(/nope\.db/)]);
  }, 60_000);
});

// The golden snapshot (env PARITY_PYTHON_DB, like the other golden suites). Never written: a copy is migrated.
const golden = process.env.PARITY_PYTHON_DB?.trim();
describe.skipIf(!golden)('compare on the golden audit.db snapshot', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-compare-golden-'));
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('migrated into a temp data dir: 0 differences in every collection', () => {
    const copy = path.join(dir, 'audit-copy.db');
    fs.copyFileSync(golden!, copy);
    const app = path.join(dir, 'data', 'pdp-audit.db');
    migrateFromPython({ from: copy, to: app, httpCache: false });
    const c = compareFiles(copy, app);
    expect(c.differing).toEqual([]);
    const totals = (side: 'python' | 'app') => c.cells.reduce((n, x) => n + x[side], 0);
    expect(totals('app')).toBe(totals('python'));
    expect(totals('python')).toBeGreaterThan(0);
  }, 120_000);
});
