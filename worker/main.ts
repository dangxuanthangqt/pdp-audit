// Process entry for `npm run worker`. No "am I the main module" guard on purpose: that check is
// fragile on Windows (drive-letter case, 8.3 paths, symlinks) and would exit 0 without running.
import '@/lib/db/load-local-env-on-import';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { getDbFilePath, loadLocalEnv } from '@/lib/db/paths';
import { nowIso } from '@/lib/db/time';
import { createWorker, WorkerLockError } from './index';

const log = (msg: string) => console.log(`[worker ${nowIso()}] ${msg}`);

// SIGBREAK is what Windows sends on Ctrl+Break / console close; SIGHUP on POSIX terminal close.
const STOP_SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'] as const;

async function main(): Promise<void> {
  loadLocalEnv();
  const file = getDbFilePath();
  const handle = openDatabase(file);
  const worker = createWorker({ handle });

  let stopping = false;
  for (const signal of STOP_SIGNALS) {
    process.on(signal, () => {
      if (stopping) process.exit(1); // second signal: do not wait for the handler
      stopping = true;
      log(`${signal} received, stopping`);
      worker.stop();
    });
  }

  try {
    log(`starting, database ${file}`);
    await worker.start();
    log('stopped');
  } finally {
    closeHandle(handle);
  }
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(err instanceof WorkerLockError ? `[worker] ${message}` : `[worker] fatal: ${message}`);
  process.exitCode = 1;
});
