// Read the Python tool's audit.db without creating or changing any file in the Python folder.
//
// Python keeps audit.db in WAL mode (audit/db.py: PRAGMA journal_mode=WAL). SQLite opening a WAL database, even
// read-only, creates `audit.db-wal` and `audit.db-shm` next to it when they are missing, writes into an existing -shm,
// and cannot open it at all in a folder it may not write. `immutable=1` would avoid that, but it ignores the -wal, so
// every row Python has not checkpointed yet (the tool still open, or killed) would be missed; better-sqlite3 13 is also
// built without URI filenames. So the file and its -wal are copied into a private temp folder and the COPY is opened
// read-only (SQLite rebuilds the -shm index from the copied -wal there). close() deletes that folder.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';

const COPY_ATTEMPTS = 3;
const CHUNK_BYTES = 1 << 20;

/** Byte copy through fs.open, which shares read/write/delete on Windows. copyFileSync (CopyFileW there) does not share
 * write access, so it would fail while the Python tool has the file open. */
function copyBytes(from: string, to: string): void {
  const src = fs.openSync(from, 'r');
  try {
    const dst = fs.openSync(to, 'w');
    try {
      const buf = Buffer.allocUnsafe(CHUNK_BYTES);
      for (let n = fs.readSync(src, buf, 0, CHUNK_BYTES, null); n > 0; n = fs.readSync(src, buf, 0, CHUNK_BYTES, null)) {
        fs.writeSync(dst, buf, 0, n);
      }
    } finally {
      fs.closeSync(dst);
    }
  } finally {
    fs.closeSync(src);
  }
}

/** Size and modification time, or null when the file does not exist. */
function stamp(file: string): string | null {
  const s = fs.statSync(file, { throwIfNoEntry: false });
  return s ? `${s.size}/${s.mtimeMs}` : null;
}

/**
 * audit.db and its -wal copied as ONE state: when either changed while it was copied (a Python scan writing, a
 * checkpoint), the copy is made again; after COPY_ATTEMPTS it gives up rather than read a torn pair.
 */
function copyAsOneState(file: string, dir: string): string {
  const copy = path.join(dir, 'audit.db');
  const wal = `${file}-wal`;
  for (let attempt = 1; ; attempt++) {
    const before = [stamp(file), stamp(wal)];
    copyBytes(file, copy);
    if (before[1] === null) fs.rmSync(`${copy}-wal`, { force: true });
    else copyBytes(wal, `${copy}-wal`);
    if (stamp(file) === before[0] && stamp(wal) === before[1]) return copy;
    if (attempt === COPY_ATTEMPTS) {
      throw new Error(`${file} kept changing while it was copied (is the Python tool scanning?). Wait until it is idle and run again.`);
    }
  }
}

/** A read-only connection to a private copy; close() also deletes the copy. */
class PrivateCopyDatabase extends Database {
  readonly #dir: string;

  constructor(copy: string, dir: string) {
    super(copy, { readonly: true, fileMustExist: true });
    this.#dir = dir;
  }

  override close(): this {
    try {
      return super.close();
    } finally {
      fs.rmSync(this.#dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); // Windows frees files late
    }
  }
}

/** Open a private, read-only copy of the Python `audit.db` at `file` (+ its -wal). Call close() to delete the copy. */
export function openPrivateCopy(file: string): Database.Database {
  if (!fs.existsSync(file)) throw new Error(`database file not found: ${file}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-python-db-'));
  try {
    return new PrivateCopyDatabase(copyAsOneState(file, dir), dir);
  } catch (err) {
    fs.rmSync(dir, { recursive: true, force: true });
    throw err;
  }
}
