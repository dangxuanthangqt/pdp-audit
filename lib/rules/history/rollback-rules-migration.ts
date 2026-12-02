// Undo migration 0001 (the rule tables and odoo_known_values) so a build from before plan 261201 opens the database
// again: Drizzle only goes forward, and a build that knows only 0000 refuses a database with 0001 applied
// (IncompatibleSchemaError). Order of a rollback: stop web + worker → `npm run db:rollback-rules` WITH THIS BUILD →
// git revert. The new build re-applies 0001 later as empty tables and seeds the rules again; the history is lost.
//
// Refused while the web app answers or a worker holds its lock (it is taken for the duration, so no worker starts
// meanwhile); refused unless `force` when a change set came from elsewhere than the Python sync, a seed or the app's
// own schema upgrade (such rules exist only in this database); after the cutover (the database is then the only copy
// of the rules) refused unless `force` AND an `npm run rules:export` file of the current rules version was given (its
// `rules_version` equals the database's: nothing changed since that export). Backup `pre-rules-rollback-*` first; then ONE transaction: drop the tables children first
// (foreign keys are on), delete exactly the listed meta keys (no LIKE: `_` is a wildcard), delete the 0001 row of
// __drizzle_migrations matched by timestamp AND hash.

import fs from 'node:fs';
import path from 'node:path';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import type { DbHandle } from '@/lib/db/client';
import { getMigrationsDir } from '@/lib/db/paths';
import { ODOO_VALUES_META_KEYS } from '@/lib/db/schema/odoo-known-values';
import { RULES_META_KEYS } from '@/lib/db/schema/rules';
import { acquireWorkerLock, releaseWorkerLock, WorkerLockError } from '@/lib/db/worker-lock';
import { backupDatabase } from '@/lib/migrate/backup';
import { isRebuildableRuleSource, readRulesVersion } from './write-rule-change-set';

export const RULES_MIGRATION_TAG = '0001_rules_tables';
/** Children before parents: `rule_changes` references `rule_change_sets`. */
export const RULES_MIGRATION_TABLES = ['rule_changes', 'rule_change_sets', 'rule_product_types', 'rule_shared', 'odoo_known_values'] as const;

export type RollbackResult =
  | { status: 'not-applied' }
  | { status: 'refused'; reason: string }
  | { status: 'rolled-back'; backup: string; dropped: string[]; metaKeys: string[] };

export interface RollbackOptions {
  force?: boolean;
  /** True once the rules live only in the database (the script passes RULES_SOURCE_OF_TRUTH === 'app'). */
  afterCutover?: boolean;
  /** `rules_version` of the rules:export file given (--export); null/absent: none given. */
  exportedRulesVersion?: number | null;
  /** Does the web app answer? The script probes /api/health like the launcher. */
  isWebRunning: () => Promise<boolean>;
  migrationsFolder?: string;
  backupKeep?: number;
}

interface Applied {
  hash: string;
  created_at: number;
}

/** Index and hash/timestamp of 0001 in this build's migrations. */
function bundledRulesMigration(folder: string): { idx: number; hash: string; folderMillis: number } {
  const journal = JSON.parse(fs.readFileSync(path.join(folder, 'meta', '_journal.json'), 'utf8')) as { entries: { tag: string }[] };
  const idx = journal.entries.findIndex((e) => e.tag === RULES_MIGRATION_TAG);
  const bundled = readMigrationFiles({ migrationsFolder: folder });
  if (idx < 0 || !bundled[idx]) throw new Error(`this build has no migration ${RULES_MIGRATION_TAG} in ${folder}`);
  return { idx, hash: bundled[idx].hash, folderMillis: bundled[idx].folderMillis };
}

function appliedMigrations(h: Pick<DbHandle, 'sqlite'>): Applied[] {
  const exists = h.sqlite.prepare("select 1 from sqlite_master where type = 'table' and name = '__drizzle_migrations'").get();
  return exists ? (h.sqlite.prepare('select hash, created_at from __drizzle_migrations order by id').all() as Applied[]) : [];
}

/** After the cutover: why not (null = go), see the header. */
function afterCutoverRefusal(h: Pick<DbHandle, 'db'>, opts: RollbackOptions): string | null {
  const how = 'run npm run rules:export -- --out <file> first, then again with --force --export <file>';
  if (!opts.force) return `after the cutover the database is the only copy of the rules: ${how}`;
  if (opts.exportedRulesVersion === undefined || opts.exportedRulesVersion === null) return `--force after the cutover needs an export of the rules, and there is no export: ${how}`;
  const current = readRulesVersion(h);
  if (opts.exportedRulesVersion !== current) {
    return `the export (rules version ${opts.exportedRulesVersion}) is older than the last rule change (rules version ${current}): ${how}`;
  }
  return null;
}

function foreignSources(h: Pick<DbHandle, 'sqlite'>): string[] {
  const rows = h.sqlite.prepare('select distinct source from rule_change_sets order by source').all() as { source: string }[];
  return rows.map((r) => r.source).filter((s) => !isRebuildableRuleSource(s));
}

export async function rollbackRulesMigration(h: DbHandle, opts: RollbackOptions): Promise<RollbackResult> {
  const refuse = (reason: string): RollbackResult => ({ status: 'refused', reason });
  const target = bundledRulesMigration(opts.migrationsFolder ?? getMigrationsDir());
  const applied = appliedMigrations(h);
  if (applied.length <= target.idx) return { status: 'not-applied' };
  if (applied.length > target.idx + 1) {
    return refuse(`${applied.length - target.idx - 1} migration(s) were applied after ${RULES_MIGRATION_TAG}: roll those back first`);
  }
  const row = applied[target.idx]!;
  if (row.hash !== target.hash || row.created_at !== target.folderMillis) {
    return refuse(`the applied migration #${target.idx} is not this build's ${RULES_MIGRATION_TAG} (other hash or timestamp)`);
  }
  if (await opts.isWebRunning()) return refuse('the web app is running (/api/health answers): stop it first (close the PDP Audit window)');

  let token: string;
  try {
    token = acquireWorkerLock(h.sqlite);
  } catch (err) {
    if (err instanceof WorkerLockError) return refuse(err.message);
    throw err;
  }
  try {
    const foreign = foreignSources(h);
    if (!opts.force && foreign.length) {
      return refuse(
        `change sets with source ${foreign.join(', ')} exist: those rules are only in this database and the seed cannot rebuild them. ` +
          'Export them first, or run again with --force',
      );
    }
    const cutoverRefusal = opts.afterCutover ? afterCutoverRefusal(h, opts) : null;
    if (cutoverRefusal) return refuse(cutoverRefusal);
    const backup = backupDatabase(h.sqlite, { prefix: 'pre-rules-rollback', dir: path.join(path.dirname(h.file), 'backups'), keep: opts.backupKeep });
    const metaKeys = [...RULES_META_KEYS, ...ODOO_VALUES_META_KEYS];
    h.sqlite
      .transaction(() => {
        for (const table of RULES_MIGRATION_TABLES) h.sqlite.exec(`DROP TABLE IF EXISTS "${table}"`);
        h.sqlite.prepare(`DELETE FROM meta WHERE key IN (${metaKeys.map(() => '?').join(', ')})`).run(...metaKeys);
        const gone = h.sqlite.prepare('DELETE FROM __drizzle_migrations WHERE created_at = ? AND hash = ?').run(target.folderMillis, target.hash);
        if (gone.changes !== 1) throw new Error(`expected to remove one ${RULES_MIGRATION_TAG} row from __drizzle_migrations, removed ${gone.changes}`);
      })
      .immediate();
    return { status: 'rolled-back', backup: backup.file, dropped: [...RULES_MIGRATION_TABLES], metaKeys };
  } finally {
    releaseWorkerLock(h.sqlite, token);
  }
}
