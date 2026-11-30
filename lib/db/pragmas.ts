import type { Database } from 'better-sqlite3';
import { sleepSync } from './sleep-sync';

export const BUSY_TIMEOUT_MS = 5000;

const WAL_ATTEMPTS = 10;
const WAL_BACKOFF_MS = 50;

/**
 * Switching a fresh file to WAL needs an exclusive lock that the busy handler does not
 * cover, so two processes creating the database together can get SQLITE_BUSY. Retry.
 */
function enableWal(sqlite: Database): void {
  for (let attempt = 1; ; attempt++) {
    try {
      const mode = String(sqlite.pragma('journal_mode = WAL', { simple: true })).toLowerCase();
      if (mode !== 'wal') {
        throw new Error(`SQLite refused WAL (journal_mode=${mode}). Put PDP_DATA_DIR on a local disk, not a network share.`);
      }
      return;
    } catch (err) {
      const busy = (err as { code?: string }).code?.startsWith('SQLITE_BUSY') ?? false;
      if (!busy || attempt >= WAL_ATTEMPTS) throw err;
      sleepSync(WAL_BACKOFF_MS * attempt);
    }
  }
}

/**
 * Web and worker write the same file, so WAL + busy_timeout are mandatory. In-memory
 * databases cannot use WAL; they are only for throwaway callers.
 */
export function applyPragmas(sqlite: Database, opts: { inMemory?: boolean } = {}): void {
  sqlite.pragma(`busy_timeout = ${BUSY_TIMEOUT_MS}`);
  if (!opts.inMemory) enableWal(sqlite);
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('synchronous = NORMAL');
}
