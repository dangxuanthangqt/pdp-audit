// Back up the app database: VACUUM INTO data/backups/audit-YYYYMMDD-HHmmss.db, PRAGMA integrity_check on the copy,
// keep the newest N (env PDP_BACKUP_KEEP, default 10). Safe while the web app and the worker are writing.
//
//   npx tsx scripts/backup.ts [--keep <n>]

import { closeDb, getDbHandle } from '@/lib/db/client';
import { loadLocalEnv } from '@/lib/db/paths';
import { backupDatabase } from '@/lib/migrate/backup';

function main(): number {
  loadLocalEnv();
  const i = process.argv.indexOf('--keep');
  const keep = i >= 0 ? Number(process.argv[i + 1]) : undefined;
  try {
    const r = backupDatabase(getDbHandle().sqlite, { keep });
    console.log(`Backup written: ${r.file} (${(r.bytes / 1024 / 1024).toFixed(1)} MB, integrity ${r.integrity})`);
    for (const f of r.removed) console.log(`Removed old backup: ${f}`);
    return 0;
  } catch (err) {
    console.error(`Backup failed: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  } finally {
    closeDb();
  }
}

process.exitCode = main();
