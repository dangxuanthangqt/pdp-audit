// Refuses to start a real-data run when it could hurt the live app or the live site. Everything here only READS the live
// database (readonly connection) and the live rate-limit log; a refusal is a plain message telling what to do.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { PROJECT_ROOT, REAL_ENV, readLocalEnv } from './real-run-paths';

/** Job types that talk to lovepop.com for a long time: the live app must not be scanning while the test scans too. */
const HEAVY_JOB_TYPES = ['catalog', 'scan', 'check', 'season', 'members', 'holidays'];
/** A 429 this recent means the site is blocking us: a real scan would only fail. */
const RECENT_429_MS = 15 * 60_000;

export class RealRunRefused extends Error {
  constructor(message: string) {
    super(`real-data E2E refused: ${message}`);
    this.name = 'RealRunRefused';
  }
}

const real = (p: string): string => {
  const r = fs.realpathSync.native(p);
  return process.platform === 'win32' ? r.toLowerCase() : r;
};

/** The live database file: E2E_REAL_SOURCE_DB, else <PDP_DATA_DIR of the local env file, else ./data>/pdp-audit.db. */
export function liveDatabaseFile(): string {
  const fromEnv = process.env[REAL_ENV.sourceDb]?.trim();
  if (fromEnv) return path.resolve(fromEnv);
  const dataDir = readLocalEnv().PDP_DATA_DIR?.trim() || path.join(PROJECT_ROOT, 'data');
  return path.resolve(dataDir, 'pdp-audit.db');
}

function assertSourceExists(source: string): void {
  if (!fs.existsSync(source)) {
    throw new RealRunRefused(
      `the live database ${source} does not exist. Set ${REAL_ENV.sourceDb} to the data\\pdp-audit.db of the app you use ` +
      '(a git worktree has no data folder of its own).',
    );
  }
}

function assertRunDirIsSafe(runDir: string, source: string): void {
  const tmp = real(os.tmpdir());
  const run = real(runDir);
  const liveDir = real(path.dirname(source));
  if (!run.startsWith(tmp + path.sep)) throw new RealRunRefused(`the run folder ${runDir} is not under the temp folder ${os.tmpdir()}`);
  if (run === liveDir || run.startsWith(liveDir + path.sep) || liveDir.startsWith(run + path.sep)) {
    throw new RealRunRefused(`the run folder ${runDir} overlaps the live data folder ${path.dirname(source)}`);
  }
  const dataDirEnv = process.env.PDP_DATA_DIR?.trim();
  if (dataDirEnv && real(path.resolve(dataDirEnv)) === run) throw new RealRunRefused('PDP_DATA_DIR points at the run folder');
}

function assertNoHeavyLiveJob(source: string): void {
  const db = new Database(source, { readonly: true, fileMustExist: true, timeout: 10_000 });
  try {
    const marks = HEAVY_JOB_TYPES.map(() => '?').join(',');
    const busy = db.prepare(`SELECT id, type FROM jobs WHERE status = 'running' AND type IN (${marks})`).all(...HEAVY_JOB_TYPES) as { id: number; type: string }[];
    if (busy.length > 0) {
      const list = busy.map((j) => `#${j.id} ${j.type}`).join(', ');
      throw new RealRunRefused(`the live app is running ${list}. Wait for it to finish: two tools must not scan lovepop.com at once.`);
    }
  } finally {
    db.close();
  }
}

/** Naive local time `YYYY-MM-DDTHH:MM:SS` at the start of a line of rate_limits.log (lib/db/time.ts format). */
function assertNoRecent429(source: string, now = Date.now()): void {
  const log = path.join(path.dirname(source), 'logs', 'rate_limits.log');
  if (!fs.existsSync(log)) return;
  const lines = fs.readFileSync(log, 'utf8').split('\n');
  let last = 0;
  for (const line of lines) {
    const stamp = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})\tHTTP 429/.exec(line)?.[1];
    if (stamp) last = Math.max(last, new Date(stamp).getTime()); // no zone suffix: parsed as local time, like it was written
  }
  if (last > 0 && now - last < RECENT_429_MS) {
    throw new RealRunRefused(`lovepop.com answered HTTP 429 at ${new Date(last).toLocaleTimeString()} (less than 15 min ago). Try again later.`);
  }
}

/** Runs every check; returns the live database file to copy. */
export function assertSafeToRun(runDir: string): string {
  const source = liveDatabaseFile();
  assertSourceExists(source);
  assertRunDirIsSafe(runDir, source);
  assertNoHeavyLiveJob(source);
  if (process.env[REAL_ENV.strict] !== '1') assertNoRecent429(source);
  return source;
}
