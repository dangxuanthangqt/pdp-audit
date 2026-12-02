// Process entry for `npm run worker`. No "am I the main module" guard on purpose: that check is
// fragile on Windows (drive-letter case, 8.3 paths, symlinks) and would exit 0 without running.
import '@/lib/db/load-local-env-on-import';
import { closeHandle, openDatabase, setProcessDbHandle } from '@/lib/db/client';
import { getDbFilePath, loadLocalEnv } from '@/lib/db/paths';
import { nowIso } from '@/lib/db/time';
import { ensureRulesOnce } from '@/lib/rules/app-rule-source';
import { warnRetiredChildrenEnvOnce } from '@/lib/rules/retired-children-env';
import { createWorker, WorkerLockError } from './index';
import { isShutdownMessage } from './shutdown-message';

const log = (msg: string) => console.log(`[worker ${nowIso()}] ${msg}`);

// SIGBREAK is what Windows sends on Ctrl+Break / console close; SIGHUP on POSIX terminal close.
const STOP_SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'] as const;

async function main(): Promise<void> {
  loadLocalEnv();
  const file = getDbFilePath();
  const handle = openDatabase(file);
  setProcessDbHandle(handle); // the rules (loadAllRules) read through this connection too: one per process
  warnRetiredChildrenEnvOnce(log);
  // Empty rule tables filled from rules/rules-seed.json, once this worker holds the lock (a second worker refused by
  // the lock never seeds) and before the first job.
  const importRules = () => {
    if (ensureRulesOnce(handle, log).status === 'current') log('rules present in the database');
  };
  const worker = createWorker({ handle, onLocked: importRules });

  let stopping = false;
  const stop = (why: string) => {
    if (stopping) return;
    stopping = true;
    log(`${why}, stopping`);
    worker.stop();
  };
  let signalled = false;
  for (const signal of STOP_SIGNALS) {
    process.on(signal, () => {
      if (signalled) process.exit(1); // second signal: do not wait for the handler
      signalled = true;
      stop(`${signal} received`);
    });
  }
  // The launcher's stop request (scripts/start.ts, IPC channel): the same graceful path on every OS. Not a "second
  // signal": on Windows a Ctrl+C reaches the worker both as SIGINT and as this message, in either order.
  const onMessage = (message: unknown) => {
    if (isShutdownMessage(message)) stop('shutdown requested by the launcher');
  };
  process.on('message', onMessage);

  try {
    log(`starting, database ${file}`);
    await worker.start();
    log('stopped');
  } finally {
    process.off('message', onMessage); // a listened-to IPC channel would keep the process alive
    closeHandle(handle);
  }
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(err instanceof WorkerLockError ? `[worker] ${message}` : `[worker] fatal: ${message}`);
  process.exitCode = 1;
});
