// Worker thread for the backup test: keeps writing jobs rows (like the worker does) until told to stop.
import { parentPort, workerData } from 'node:worker_threads';
import Database from 'better-sqlite3';

const db = new Database(workerData.file, { timeout: 5000 });
db.pragma('journal_mode = WAL');
db.pragma('busy_timeout = 5000');
const insert = db.prepare("INSERT INTO jobs(type, status, payload, created_at, progress_message) VALUES('scan', 'running', ?, '2026-11-30T10:00:00', ?)");
const flag = new Int32Array(workerData.stop);
let n = 0;
parentPort.postMessage({ started: true });
while (Atomics.load(flag, 0) === 0) {
  db.transaction(() => {
    for (let i = 0; i < 20; i++) insert.run(JSON.stringify({ n }), 'x'.repeat(200));
  })();
  n += 20;
}
db.close();
parentPort.postMessage({ written: n });
