// conftest.py / `db.connect(":memory:")` for the ported tests: a fresh database with the real Drizzle migrations,
// plus raw-SQL helpers so test seeds read like the Python ones. Column names are the Python ones; the TS schema
// adds a few columns with defaults (odoo_products.data_types, reviews.rule_wrong …), so seeds name their columns.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach } from 'vitest';
import { closeHandle, closeDb, openDatabase, type DbHandle } from '@/lib/db/client';

type Param = string | number | bigint | null | Buffer;
export type Row = Record<string, unknown>;

/** `db.connect(":memory:")`. */
export const openMemoryDb = (): DbHandle => openDatabase(':memory:');

/** `conn.execute(sql, params)` for writes. */
export const exec = (h: DbHandle, sql: string, ...params: Param[]): void => {
  h.sqlite.prepare(sql).run(...params);
};
/** `conn.execute(sql, params).fetchone()` (as an object, undefined when no row). */
export const one = (h: DbHandle, sql: string, ...params: Param[]): Row | undefined =>
  h.sqlite.prepare(sql).get(...params) as Row | undefined;
/** `conn.execute(sql, params).fetchall()`. */
export const all = (h: DbHandle, sql: string, ...params: Param[]): Row[] => h.sqlite.prepare(sql).all(...params) as Row[];
/** `conn.execute(sql, params).fetchone()[0]`. */
export const scalar = (h: DbHandle, sql: string, ...params: Param[]): unknown => {
  const r = h.sqlite.prepare(sql).raw().get(...params) as unknown[] | undefined;
  return r?.[0];
};

/** `db.set_meta` (seed only; production code writes meta through its own module). */
export const setMeta = (h: DbHandle, key: string, value: string | null): void =>
  exec(h, 'INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, value);
/** `db.get_meta`. */
export const getMeta = (h: DbHandle, key: string): string | null =>
  (one(h, 'SELECT value FROM meta WHERE key=?', key)?.value as string | undefined) ?? null;

/**
 * pytest `tmp_path` + file databases (`db.connect(tmp_path / "t.db")`), cleaned after each test. `useAppDb()`
 * also points lib/db getDbHandle() at the folder (env PDP_DATA_DIR), replacing Python's monkeypatched
 * `webapp._conn`, and returns the path the app opens.
 */
export function tmpPathFixture() {
  const dirs: string[] = [];
  const handles: DbHandle[] = [];
  const envBefore = process.env.PDP_DATA_DIR;
  afterEach(() => {
    closeDb();
    for (const h of handles.splice(0)) closeHandle(h);
    for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
    if (envBefore === undefined) delete process.env.PDP_DATA_DIR;
    else process.env.PDP_DATA_DIR = envBefore;
  });
  const tmpPath = (): string => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-ported-'));
    dirs.push(d);
    return d;
  };
  return {
    tmpPath,
    connect(file: string): DbHandle {
      const h = openDatabase(file);
      handles.push(h);
      return h;
    },
    useAppDb(): string {
      const dir = tmpPath();
      process.env.PDP_DATA_DIR = dir;
      return path.join(dir, 'pdp-audit.db');
    },
  };
}
