// Clear a worker lock left by a crash or a reboot, without a sqlite3 client (Windows ships none).
//
//   npm run worker:unlock [-- --force]
//
// Refused (exit 1) while the lock holder is alive and beat in the last 30 s: a worker really runs, stop it first.
// --force removes the lock anyway. The web app does not hold this lock and may stay open.

import '@/lib/db/load-local-env-on-import';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { getDbFilePath, loadLocalEnv } from '@/lib/db/paths';
import { clearWorkerLock } from '@/lib/db/worker-lock';

const seconds = (ms: number | null): string => (ms === null ? 'unknown' : `${Math.max(Math.round(ms / 1000), 0)} s`);

function main(): number {
  loadLocalEnv();
  const force = process.argv.slice(2).includes('--force');
  let handle;
  try {
    handle = openDatabase(getDbFilePath());
    const r = clearWorkerLock(handle.sqlite, { force });
    if (r.status === 'none') {
      console.log('No worker lock is set: a worker can start.');
    } else if (r.status === 'cleared') {
      console.log(`Removed the worker lock of pid ${r.pid ?? 'unknown'} (last heartbeat ${seconds(r.heartbeatAgeMs)} ago).`);
    } else {
      console.error(
        `A worker looks alive: pid ${r.pid}, last heartbeat ${seconds(r.heartbeatAgeMs)} ago. Stop it first ` +
          '(Ctrl+C in its window, or close the PDP Audit window). If you are sure no worker runs, use: npm run worker:unlock -- --force',
      );
      return 1;
    }
    return 0;
  } catch (err) {
    console.error(`worker:unlock failed: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  } finally {
    if (handle) closeHandle(handle);
  }
}

process.exitCode = main();
