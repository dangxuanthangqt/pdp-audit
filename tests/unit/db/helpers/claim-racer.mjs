// Worker-thread body for the true-concurrency claim test: each racer owns its own
// better-sqlite3 connection and claims when the main thread opens the gate.
import { parentPort, workerData } from 'node:worker_threads';
import Database from 'better-sqlite3';
import { claimNextJob } from '../../../../worker/claim.ts';

const { file, sab } = workerData;
const gate = new Int32Array(sab);
const sqlite = new Database(file, { timeout: 5000 });
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('busy_timeout = 5000');

let seen = 0;
parentPort.on('message', (msg) => {
  if (msg === 'close') {
    sqlite.close();
    parentPort.postMessage({ closed: true });
  }
});
parentPort.postMessage({ ready: true });

for (;;) {
  Atomics.wait(gate, 0, seen); // sleeps until the main thread bumps the round number
  const round = Atomics.load(gate, 0);
  if (round < 0) break;
  seen = round;
  const id = claimNextJob(sqlite, '2026-11-30T10:00:00') // fixed literal: the race does not depend on the clock;
  parentPort.postMessage({ round, id });
}
sqlite.close();
