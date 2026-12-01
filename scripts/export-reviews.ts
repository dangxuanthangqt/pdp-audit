// Rollback aid: export the reviews, Done marks and image feedback made in the app to CSV (opens in Excel), so they can
// be re-entered in the Python tool after a rollback. The database is opened read-only.
//
//   npm run export:reviews [-- --since 2026-12-15] [--out <folder>]
//
// --since: only what was written at or after that local date/time (e.g. the cutover day). --out: default
// <data dir>/exports/rollback-<time>. Exit code: 0 written, 2 bad usage or the database cannot be read.

import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { getDataDir, getDbFilePath, loadLocalEnv } from '@/lib/db/paths';
import { nowIso } from '@/lib/db/time';
import { csvTable, readRollbackExport, SINCE_FORMAT } from './export-reviews/rollback-csv';

const USAGE = 'usage: npm run export:reviews -- [--since YYYY-MM-DD[THH:MM[:SS]]] [--out <folder>]';

function parseArgs(argv: string[]): { since: string | null; out: string } {
  const opts = { since: null as string | null, out: path.join(getDataDir(), 'exports', `rollback-${nowIso().replace(/[-:]/g, '').replace('T', '-')}`) };
  for (let i = 0; i < argv.length; i += 2) {
    const [flag, value] = [argv[i], argv[i + 1]];
    if (flag === '--since' && value && SINCE_FORMAT.test(value)) opts.since = value;
    else if (flag === '--out' && value && !value.startsWith('--')) opts.out = path.resolve(value);
    else throw new Error(`bad argument ${flag ?? ''} ${value ?? ''}\n${USAGE}`);
  }
  return opts;
}

function main(argv: string[]): number {
  loadLocalEnv();
  let db: Database.Database | undefined;
  try {
    const { since, out } = parseArgs(argv);
    db = new Database(getDbFilePath(), { readonly: true, fileMustExist: true });
    const data = readRollbackExport(db, since);
    fs.mkdirSync(out, { recursive: true });
    console.log(`Export of ${getDbFilePath()}${since ? ` since ${since}` : ''} into ${out}`);
    for (const [name, table] of [['reviews.csv', data.reviews], ['signoffs.csv', data.signoffs], ['image-feedback.csv', data.imageFeedback]] as const) {
      fs.writeFileSync(path.join(out, name), csvTable(table.header, table.rows));
      console.log(`  ${name}: ${table.rows.length} row${table.rows.length === 1 ? '' : 's'}`);
    }
    return 0;
  } catch (err) {
    console.error(`export:reviews failed: ${err instanceof Error ? err.message : String(err)}`);
    return 2;
  } finally {
    db?.close();
  }
}

process.exitCode = main(process.argv.slice(2));
