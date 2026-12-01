// Undo migration 0001 (rule tables + odoo_known_values) so the build from before plan 261201 can open the database.
// Run it WITH THIS BUILD, after stopping the web app and the worker, and BEFORE `git revert` (the reverted build has
// neither the migration nor this script). See lib/rules/history/rollback-rules-migration.ts for the checks.
//
//   npm run db:rollback-rules [-- --db <file>] [--force]
//
// --db: default the app database (env PDP_DATA_DIR). --force: roll back even when change sets came from elsewhere than
// the Python sync (those rules are lost; the backup keeps them). The database is opened WITHOUT migrating it.
// Exit code: 0 rolled back or nothing to do, 1 refused or failed, 2 bad usage or no such file.

import '@/lib/db/load-local-env-on-import';
import fs from 'node:fs';
import path from 'node:path';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';
import { getDbFilePath } from '@/lib/db/paths';
import { rollbackRulesMigration, RULES_MIGRATION_TAG } from '@/lib/rules/history/rollback-rules-migration';
import { APP_HOST, appPort, isHealthy } from './start/start-plan';

const USAGE = 'usage: npm run db:rollback-rules -- [--db <pdp-audit.db>] [--force]';

function parseArgs(argv: string[]): { file: string; force: boolean } | null {
  const opts = { file: getDbFilePath(), force: false };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--force') opts.force = true;
    else if (flag === '--db' && argv[i + 1] && !argv[i + 1]!.startsWith('--')) opts.file = path.resolve(argv[++i]!);
    else return null;
  }
  return opts;
}

async function main(argv: string[]): Promise<number> {
  const opts = parseArgs(argv);
  if (!opts) {
    console.error(USAGE);
    return 2;
  }
  if (!fs.existsSync(opts.file)) {
    console.error(`No database at ${opts.file}\n${USAGE}`);
    return 2;
  }
  let handle: DbHandle | undefined;
  try {
    handle = openDatabase(opts.file, { migrate: false });
    const url = `http://${APP_HOST}:${appPort(process.env)}`;
    const res = await rollbackRulesMigration(handle, { force: opts.force, isWebRunning: () => isHealthy(url) });
    if (res.status === 'not-applied') {
      console.log(`Migration ${RULES_MIGRATION_TAG} is not applied: nothing to do (${opts.file}).`);
      return 0;
    }
    if (res.status === 'refused') {
      console.error(`Rollback refused: ${res.reason}`);
      return 1;
    }
    console.log(`Rolled back migration ${RULES_MIGRATION_TAG} in ${opts.file}`);
    console.log(`  backup: ${res.backup}`);
    console.log(`  dropped tables: ${res.dropped.join(', ')}`);
    console.log(`  removed meta keys: ${res.metaKeys.join(', ')}`);
    console.log('The older build can open this database now. Starting this build again re-creates empty rule tables.');
    return 0;
  } catch (err) {
    console.error(`db:rollback-rules failed: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  } finally {
    if (handle) closeHandle(handle);
  }
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (err: unknown) => {
    console.error(`db:rollback-rules failed: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  },
);
