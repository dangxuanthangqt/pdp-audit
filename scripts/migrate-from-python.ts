// Copy the Python tool's audit.db into the app database (cutover step 4).
//
//   npx tsx scripts/migrate-from-python.ts --from <audit.db> [--to <app db>] [--dry-run] [--force] [--http-cache <dir> | --no-http-cache]
//
// Idempotent (a second run inserts and updates nothing), one transaction, the source read through a private copy (no
// file in the Python folder is created or changed). --to defaults to the app database (env PDP_DATA_DIR). Writing into
// a database that already has data first takes a backup. A target holding data the new app wrote (jobs, reviews or
// Done made in it) is refused unless --force (user decision 1).
// Exit code: 0 done, 1 failed (nothing written) or the review sample did not match, 2 usage / refused.

import { IncompatibleSchemaError } from '@/lib/db/migrate';
import { getDbFilePath, loadLocalEnv } from '@/lib/db/paths';
import { formatMigrationReport } from '@/lib/migrate/migration-report';
import { migrateFromPython, MigrationRefused } from '@/lib/migrate/run-migration';

const USAGE = 'usage: tsx scripts/migrate-from-python.ts --from <audit.db> [--to <db>] [--dry-run] [--force] [--http-cache <dir> | --no-http-cache]';

function parseArgs(argv: string[]) {
  const opts: { from?: string; to?: string; dryRun: boolean; force: boolean; httpCache?: string | false } = { dryRun: false, force: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    const value = (): string => {
      const v = argv[++i];
      if (!v || v.startsWith('--')) throw new MigrationRefused(`${a} needs a value\n${USAGE}`);
      return v;
    };
    if (a === '--from') opts.from = value();
    else if (a === '--to') opts.to = value();
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--force') opts.force = true;
    else if (a === '--http-cache') opts.httpCache = value();
    else if (a === '--no-http-cache') opts.httpCache = false;
    else throw new MigrationRefused(`unknown argument ${a}\n${USAGE}`);
  }
  if (!opts.from) throw new MigrationRefused(USAGE);
  return { ...opts, from: opts.from };
}

function main(): number {
  loadLocalEnv();
  try {
    const args = parseArgs(process.argv.slice(2));
    const report = migrateFromPython({ ...args, to: args.to ?? getDbFilePath() });
    console.log(formatMigrationReport(report));
    return report.sample.failures.length ? 1 : 0;
  } catch (err) {
    if (err instanceof MigrationRefused) {
      console.error(err.message);
      return 2;
    }
    if (err instanceof IncompatibleSchemaError) {
      // never advise deleting: the target may hold real reviews and sign-offs
      console.error('The target database was written by a different build of the app, so nothing was migrated and nothing ' +
        'was changed. Keep the file; use the build that created it, or pass --to with a new file and migrate into that.');
      console.error(`(${err.message.split('. ')[0]})`);
      return 1;
    }
    console.error(`Migration failed, nothing was written: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }
}

process.exitCode = main();
