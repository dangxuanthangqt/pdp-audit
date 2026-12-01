// openPythonDb (lib/migrate/python-db-reader.ts), used by the migration, compare:python and the parity suites: the Python
// tool keeps audit.db in WAL mode, and a plain read-only SQLite open creates `audit.db-wal` / `audit.db-shm` next to it.
// The Python folder must not change at all (no new file, no changed byte), and rows Python has not checkpointed yet
// (still only in the -wal: the tool is open, or was killed) must still be read.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { openPythonDb } from '@/lib/migrate/python-db-reader';

const dirs: string[] = [];
const tempDir = (name: string) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `pdp-${name}-`));
  dirs.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of dirs.splice(0)) {
    fs.chmodSync(dir, 0o755);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/** Every file of the folder with its sha256: equal before and after = nothing created, deleted or written. */
const folderState = (dir: string) =>
  Object.fromEntries(fs.readdirSync(dir).sort().map((f) => [f, createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex')]));

/** A WAL-mode audit.db like Python's (audit/db.py: PRAGMA journal_mode=WAL) holding `rows` rows, closed cleanly. */
function cleanWalDb(dir: string, rows: number): string {
  const file = path.join(dir, 'audit.db');
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.exec('CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT)');
  for (let i = 0; i < rows; i++) db.prepare('INSERT INTO meta VALUES (?, ?)').run(`k${i}`, `v${i}`);
  db.close();
  return file;
}

/** Reads every row through openPythonDb; also returns where the private copy was, to check it is gone after close(). */
function readThroughHelper(file: string): { keys: string[]; copyDir: string } {
  const db = openPythonDb(file);
  try {
    const keys = (db.prepare('SELECT key FROM meta ORDER BY key').all() as { key: string }[]).map((r) => r.key);
    return { keys, copyDir: path.dirname(db.name) };
  } finally {
    db.close();
  }
}

describe('openPythonDb reads a private copy: the Python folder never changes', () => {
  it('a WAL database Python closed cleanly: no -wal / -shm appears next to it; the copy is deleted on close', () => {
    const dir = tempDir('py-clean');
    const file = cleanWalDb(dir, 2);
    const before = folderState(dir);
    expect(Object.keys(before)).toEqual(['audit.db']);

    const { keys, copyDir } = readThroughHelper(file);
    expect(keys).toEqual(['k0', 'k1']);
    expect(folderState(dir)).toEqual(before);
    expect(path.resolve(copyDir)).not.toBe(path.resolve(dir));
    expect(fs.existsSync(copyDir)).toBe(false);
  });

  it('rows only in the -wal (Python open, or killed: -wal left, no -shm) are read; no file is created or written', () => {
    const live = tempDir('py-live');
    const writer = new Database(path.join(live, 'audit.db'));
    try {
      writer.pragma('journal_mode = WAL');
      writer.pragma('wal_autocheckpoint = 0'); // what follows stays in the -wal
      writer.exec("CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT); INSERT INTO meta VALUES ('k0', 'v0')");
      writer.pragma('wal_checkpoint(TRUNCATE)');
      writer.exec("INSERT INTO meta VALUES ('k1', 'v1'), ('k2', 'v2')");
      expect(fs.statSync(path.join(live, 'audit.db-wal')).size).toBeGreaterThan(0);

      // Python still running: audit.db, -wal and -shm all present, the writer connection open.
      const liveNames = fs.readdirSync(live).sort();
      expect(readThroughHelper(path.join(live, 'audit.db')).keys).toEqual(['k0', 'k1', 'k2']);
      expect(fs.readdirSync(live).sort()).toEqual(liveNames);

      // Python killed: audit.db + a -wal holding committed rows, no -shm.
      const killed = tempDir('py-killed');
      for (const f of ['audit.db', 'audit.db-wal']) fs.copyFileSync(path.join(live, f), path.join(killed, f));
      const before = folderState(killed);
      expect(readThroughHelper(path.join(killed, 'audit.db')).keys).toEqual(['k0', 'k1', 'k2']);
      expect(folderState(killed)).toEqual(before);
    } finally {
      writer.close();
    }
  });

  it.skipIf(process.platform === 'win32')('works in a folder it may not write (a plain read-only open fails there)', () => {
    const dir = tempDir('py-readonly');
    const file = cleanWalDb(dir, 1);
    fs.chmodSync(dir, 0o555);
    expect(readThroughHelper(file).keys).toEqual(['k0']);
    expect(fs.readdirSync(dir)).toEqual(['audit.db']);
  });

  it('a missing file is refused with its path', () => {
    const missing = path.join(tempDir('py-missing'), 'audit.db');
    expect(() => openPythonDb(missing)).toThrow(missing);
  });
});
