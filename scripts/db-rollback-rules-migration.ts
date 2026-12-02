// Undo the latest rules migration so an older build can open the database: 0002 (rule_drafts, rule_catalog_notes,
// odoo_known_values.ack_note; the rules and their history stay) first, run it again for 0001 (rule tables +
// odoo_known_values: the build from before plan 261201).
// Run it WITH THIS BUILD, after stopping the web app and the worker, and BEFORE `git revert` (the reverted build has
// neither the migration nor this script). See lib/rules/history/rollback-rules-migration.ts for the checks.
//
//   npm run db:rollback-rules [-- --db <file>] [--force] [--export <rules:export file>]
//
// --db: default the app database (env PDP_DATA_DIR). --force: roll back even when change sets came from elsewhere than
// a seed or a schema upgrade (those rules are lost; the backup keeps them), or when 0002 holds applied drafts, catalog
// notes or Odoo acknowledgement notes (lost too; the backup keeps them). Since the cutover the database is the only
// copy of the rules: refused unless --force AND --export names an `npm run rules:export` file of the current rules
// version (nothing changed since). The database is opened WITHOUT migrating it. To be removed once a later plan has
// its own undo. Exit code: 0 rolled back or nothing to do, 1 refused or failed, 2 bad usage or no such file.

import '@/lib/db/load-local-env-on-import';
import fs from 'node:fs';
import path from 'node:path';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';
import { getDbFilePath } from '@/lib/db/paths';
import { rollbackRulesMigration, RULES_MIGRATION_TAG } from '@/lib/rules/history/rollback-rules-migration';
import { readRuleFile } from '@/lib/rules/rule-file/read-rule-file';
import { RULES_SOURCE_OF_TRUTH } from '@/lib/rules/standard/issue-severity';
import { APP_HOST, appPort, isHealthy } from './start/start-plan';

const USAGE = 'usage: npm run db:rollback-rules -- [--db <pdp-audit.db>] [--force] [--export <rules-export.json>]';

function parseArgs(argv: string[]): { file: string; force: boolean; exportFile: string | null } | null {
  const opts = { file: getDbFilePath(), force: false, exportFile: null as string | null };
  const value = (i: number) => (argv[i + 1] && !argv[i + 1]!.startsWith('--') ? path.resolve(argv[i + 1]!) : null);
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--force') opts.force = true;
    else if (flag === '--db' && value(i)) opts.file = value(i++)!;
    else if (flag === '--export' && value(i)) opts.exportFile = value(i++)!;
    else return null;
  }
  return opts;
}

/** `rules_version` of a full, valid rules:export file; null when it is not one. */
function exportedRulesVersion(file: string): number | null {
  const read = readRuleFile(fs.readFileSync(file, 'utf8'));
  return read.scope === 'full' && read.issues.length === 0 ? read.rulesVersion : null;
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
  if (opts.exportFile && !fs.existsSync(opts.exportFile)) {
    console.error(`No export file at ${opts.exportFile}\n${USAGE}`);
    return 2;
  }
  const exported = opts.exportFile ? exportedRulesVersion(opts.exportFile) : null;
  if (opts.exportFile && exported === null) {
    console.error(`Rollback refused: ${opts.exportFile} is not a valid full rules:export file (npm run rules:export -- --out <file>)`);
    return 1;
  }
  let handle: DbHandle | undefined;
  try {
    handle = openDatabase(opts.file, { migrate: false });
    const url = `http://${APP_HOST}:${appPort(process.env)}`;
    const res = await rollbackRulesMigration(handle, {
      force: opts.force,
      afterCutover: RULES_SOURCE_OF_TRUTH === 'app',
      exportedRulesVersion: exported,
      isWebRunning: () => isHealthy(url),
    });
    if (res.status === 'not-applied') {
      console.log(`Migration ${RULES_MIGRATION_TAG} is not applied: nothing to do (${opts.file}).`);
      return 0;
    }
    if (res.status === 'refused') {
      console.error(`Rollback refused: ${res.reason}`);
      return 1;
    }
    console.log(`Rolled back migration ${res.migration} in ${opts.file}`);
    console.log(`  backup: ${res.backup}`);
    console.log(`  dropped tables: ${res.dropped.join(', ')}`);
    if (res.metaKeys.length) console.log(`  removed meta keys: ${res.metaKeys.join(', ')}`);
    if (res.migration !== RULES_MIGRATION_TAG) {
      console.log('The rules and their history are untouched. Starting this build again re-creates the empty drafts and notes tables (restore the backup above to keep earlier drafts). Run this command again to undo the rule tables too.');
      return 0;
    }
    console.log('The older build can open this database now. Starting this build again re-creates the rule tables and refills the rules from rules/rules-seed.json (restore the backup above to keep later rule edits and their history).');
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
