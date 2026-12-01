// Pre-flight before releasing a build that adds a migration: compare the migrations a database has applied with the
// ones this build bundles (same order, hash and timestamp), as lib/db/migrate.ts will when the app opens it. Run it on
// a COPY of each real database (the dev Mac, Vi's parallel-run database from the shared folder).
//
//   npm run db:check-migrations -- --db <copy of pdp-audit.db>
//
// Make the copy with `npm run db:backup` run by the build INSTALLED on that machine (VACUUM INTO: a consistent
// snapshot that includes the WAL frames a raw file copy can miss). Not with the new build: its db:backup opens the
// database through the app, which applies the pending migration before copying it.
//
// READ-ONLY: the file is opened read-only and never migrated (SQLite may create empty -wal/-shm files next to a WAL
// database; the database file itself keeps its bytes). Prints "OK: …" with what will apply, or "MISMATCH: …".
// Exit code: 0 OK, 1 MISMATCH (do not release this build to that machine), 2 bad usage or a file that cannot be read.

import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { getMigrationsDir } from '@/lib/db/paths';

const USAGE =
  'usage: npm run db:check-migrations -- --db <copy of pdp-audit.db>\n' +
  'Make the copy with `npm run db:backup` using the build installed on that machine (it lands in data/backups); ' +
  'not a raw file copy (it can miss WAL frames), and not the new build (its db:backup migrates before copying).';
const MISMATCH_HINT =
  'Do not release this build to that machine. Keep its backup; create a new database with this build ' +
  '(npm run db:migrate into a new file), then npm run db:migrate-python -- --from <its Python audit.db> --to <new file>. ' +
  'If it holds app data that must be kept, stop and move that data by hand (note it in docs/parallel-run-log.md).';

interface Bundled {
  tag: string;
  hash: string;
  folderMillis: number;
}

interface Applied {
  hash: string;
  created_at: number;
}

function bundledMigrations(folder: string): Bundled[] {
  const journal = JSON.parse(fs.readFileSync(path.join(folder, 'meta', '_journal.json'), 'utf8')) as { entries: { tag: string }[] };
  return readMigrationFiles({ migrationsFolder: folder }).map((m, i) => ({ tag: journal.entries[i]?.tag ?? `#${i}`, hash: m.hash, folderMillis: m.folderMillis }));
}

function readApplied(db: Database.Database): { applied: Applied[]; otherTables: number } {
  const tables = db.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%'").all() as { name: string }[];
  const has = tables.some((t) => t.name === '__drizzle_migrations');
  const applied = has ? (db.prepare('select hash, created_at from __drizzle_migrations order by id').all() as Applied[]) : [];
  return { applied, otherTables: tables.filter((t) => t.name !== '__drizzle_migrations').length };
}

/** The verdict line: applied must be a prefix of bundled (same hash and timestamp, in order). */
function compareMigrations(applied: readonly Applied[], otherTables: number, bundled: readonly Bundled[]): { ok: boolean; line: string } {
  if (applied.length > bundled.length) {
    return { ok: false, line: `MISMATCH: ${applied.length} migrations applied, this build bundles ${bundled.length} (the database comes from a newer build)` };
  }
  if (applied.length === 0 && otherTables > 0) {
    return { ok: false, line: 'MISMATCH: the database has tables but no applied migration (not made by this app, or made before migrations were recorded)' };
  }
  for (const [i, a] of applied.entries()) {
    const b = bundled[i]!;
    const diffs = [
      a.hash !== b.hash ? `hash ${a.hash.slice(0, 12)}… vs ${b.hash.slice(0, 12)}…` : '',
      a.created_at !== b.folderMillis ? `created_at ${a.created_at} vs ${b.folderMillis}` : '',
    ].filter(Boolean);
    if (diffs.length) return { ok: false, line: `MISMATCH: applied migration #${i} is not this build's ${b.tag} (${diffs.join(', ')})` };
  }
  const matched = bundled.slice(0, applied.length).map((b) => b.tag);
  const pending = bundled.slice(applied.length).map((b) => b.tag);
  const head = matched.length ? `applied ${matched.join(', ')} ${matched.length === 1 ? 'matches' : 'match'}` : 'no migration applied yet';
  return { ok: true, line: `OK: ${head}, ${pending.length ? `${pending.join(', ')} will apply` : 'nothing will apply'}` };
}

function main(argv: string[]): number {
  if (argv.length !== 2 || argv[0] !== '--db' || !argv[1]) {
    console.error(USAGE);
    return 2;
  }
  const file = path.resolve(argv[1]);
  if (!fs.existsSync(file)) {
    console.error(`No database at ${file}\n${USAGE}`);
    return 2;
  }
  let db: Database.Database | undefined;
  try {
    db = new Database(file, { readonly: true, fileMustExist: true });
    const { applied, otherTables } = readApplied(db);
    const verdict = compareMigrations(applied, otherTables, bundledMigrations(getMigrationsDir()));
    console.log(verdict.line);
    if (!verdict.ok) console.log(MISMATCH_HINT);
    return verdict.ok ? 0 : 1;
  } catch (err) {
    console.error(`db:check-migrations cannot read ${file}: ${err instanceof Error ? err.message : String(err)}`);
    return 2;
  } finally {
    db?.close();
  }
}

process.exitCode = main(process.argv.slice(2));
