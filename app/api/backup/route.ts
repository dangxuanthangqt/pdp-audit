// POST /api/backup → {ok, file, bytes, removed}: VACUUM INTO data/backups/audit-YYYYMMDD-HHmmss.db, integrity_check on
// the copy, keep the newest N (env PDP_BACKUP_KEEP, default 10). Safe while the worker writes. Localhost only.
import path from 'node:path';
import { getDbHandle } from '@/lib/db/client';
import { backupDatabase, BackupFailed } from '@/lib/migrate/backup';
import { handle, HttpError } from '@/lib/views/api-boundary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = handle('api/backup', () => {
  try {
    const r = backupDatabase(getDbHandle().sqlite);
    return Response.json({ ok: true, file: path.basename(r.file), bytes: r.bytes, integrity: r.integrity, removed: r.removed.length });
  } catch (err) {
    if (err instanceof BackupFailed) throw new HttpError(500, err.message);
    throw err;
  }
});
