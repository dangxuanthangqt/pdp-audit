// Parallel run, once a day: FAIL / MANUAL / NO_REFERENCE per collection in the Python tool's audit.db and in the app
// database, side by side. Both files are opened read-only (the Python tool may keep running).
//
//   npm run compare:python [-- --python <audit.db>] [--app <pdp-audit.db>] [--details <n>]
//
// Defaults: --python ../lovepop-pdp-audit/data/audit.db (the Python folder next to this one), --app the app database
// (env PDP_DATA_DIR). Exit code: 0 same counts and rows, 1 a difference, 2 bad usage or a file that cannot be opened.

import path from 'node:path';
import Database from 'better-sqlite3';
import { getDbFilePath, getProjectRoot, loadLocalEnv } from '@/lib/db/paths';
import { compareStatusCounts, formatComparison, readStatusRows } from './compare-with-python/status-count-diff';

const USAGE = 'usage: npm run compare:python -- [--python <audit.db>] [--app <pdp-audit.db>] [--details <n>]';

class UsageError extends Error {}

function parseArgs(argv: string[]): { python: string; app: string; detail: number } {
  const opts = {
    python: path.join(getProjectRoot(), '..', 'lovepop-pdp-audit', 'data', 'audit.db'),
    app: getDbFilePath(),
    detail: 10,
  };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i]!;
    const value = argv[++i];
    if (value === undefined || value.startsWith('--')) throw new UsageError(`${flag} needs a value\n${USAGE}`);
    if (flag === '--python') opts.python = path.resolve(value);
    else if (flag === '--app') opts.app = path.resolve(value);
    else if (flag === '--details' && /^\d+$/.test(value)) opts.detail = Number(value);
    else throw new UsageError(`unknown or bad argument ${flag} ${value}\n${USAGE}`);
  }
  return opts;
}

function readFile(label: string, file: string) {
  let db: Database.Database;
  try {
    db = new Database(file, { readonly: true, fileMustExist: true });
  } catch (err) {
    throw new UsageError(`Cannot open the ${label} database ${file}: ${err instanceof Error ? err.message : String(err)}`);
  }
  try {
    return readStatusRows(db);
  } finally {
    db.close();
  }
}

function main(argv: string[]): number {
  loadLocalEnv();
  try {
    const opts = parseArgs(argv);
    const result = compareStatusCounts(readFile('Python', opts.python), readFile('app', opts.app));
    console.log(`Python: ${opts.python}\napp:    ${opts.app}\n`);
    console.log(formatComparison(result, { detail: opts.detail }));
    return result.differing.length === 0 ? 0 : 1;
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    return 2;
  }
}

process.exitCode = main(process.argv.slice(2));
