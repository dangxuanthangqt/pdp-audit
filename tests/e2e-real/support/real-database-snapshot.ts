// The real database for this run: a consistent snapshot of the live file (VACUUM INTO on a READONLY connection, taken with
// the app's own backupDatabase, so WAL content is included and the integrity check runs), then cleaned so the test
// worker neither refuses to start nor runs the live app's queued work.

import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { nowIso } from '@/lib/db/time';
import { backupDatabase } from '@/lib/migrate/backup';
import { realRunPaths } from './real-run-paths';

export interface SnapshotInfo {
  dbFile: string;
  bytes: number;
  clearedLock: boolean;
  cancelledJobs: number;
  productTypes: number;
}

/** Copy `source` (never written) to `<runDir>/data/pdp-audit.db`. */
export function snapshotLiveDatabase(source: string, runDir: string): SnapshotInfo {
  const paths = realRunPaths(runDir);
  fs.mkdirSync(paths.dataDir, { recursive: true });
  fs.mkdirSync(paths.queueDir, { recursive: true });

  const live = new Database(source, { readonly: true, fileMustExist: true, timeout: 10_000 });
  let copy: string;
  try {
    copy = backupDatabase(live, { dir: paths.snapshotDir, prefix: 'e2e-real', keep: 1 }).file;
  } finally {
    live.close();
  }
  fs.renameSync(copy, paths.dbFile);

  // Open the COPY for writing; migrate = bring its schema to the code of this checkout (the live app may be older).
  const handle = openDatabase(paths.dbFile);
  try {
    const { sqlite } = handle;
    const clearedLock = sqlite.prepare("DELETE FROM meta WHERE key = 'worker_lock'").run().changes > 0;
    const cancelledJobs = sqlite
      .prepare("UPDATE jobs SET status = 'failed', error = 'cancelled', finished_at = ? WHERE status IN ('queued', 'running')")
      .run(nowIso()).changes;
    const left = (sqlite.prepare("SELECT count(*) AS n FROM jobs WHERE status IN ('queued', 'running')").get() as { n: number }).n;
    if (left !== 0) throw new Error(`the database copy still has ${left} queued/running jobs`);
    const productTypes = (sqlite.prepare('SELECT count(*) AS n FROM rule_product_types').get() as { n: number }).n;
    if (productTypes === 0) throw new Error('the database copy has no rules (rule_product_types is empty): is this the app database?');
    sqlite.pragma('wal_checkpoint(TRUNCATE)');
    return { dbFile: paths.dbFile, bytes: fs.statSync(paths.dbFile).size, clearedLock, cancelledJobs, productTypes };
  } finally {
    closeHandle(handle);
    fs.rmSync(path.join(paths.snapshotDir), { recursive: true, force: true });
  }
}
