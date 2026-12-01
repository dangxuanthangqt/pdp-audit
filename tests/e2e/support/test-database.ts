// Direct access to the run's database for setup steps a user cannot do from the UI (simulate a site change, a changed
// check result). One short-lived connection per call; WAL and the busy timeout let the app and the worker carry on.

import Database from 'better-sqlite3';
import { runInfo } from './run-info';

export function withTestDb<T>(fn: (db: Database.Database) => T): T {
  const db = new Database(runInfo().dbFile, { timeout: 10_000 });
  try {
    return fn(db);
  } finally {
    db.close();
  }
}

export const queryAll = <T>(sql: string, ...params: unknown[]): T[] => withTestDb((db) => db.prepare(sql).all(...params) as T[]);
export const queryOne = <T>(sql: string, ...params: unknown[]): T | undefined => withTestDb((db) => db.prepare(sql).get(...params) as T | undefined);
export const execute = (sql: string, ...params: unknown[]): number => withTestDb((db) => db.prepare(sql).run(...params).changes);
