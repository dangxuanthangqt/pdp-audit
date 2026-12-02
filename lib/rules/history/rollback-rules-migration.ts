// Undo the LATEST rules migration so an older build opens the database again: Drizzle only goes forward, and a build
// that does not know a migration refuses a database with it applied (IncompatibleSchemaError). Two exist:
//   0002 (rule_drafts, rule_catalog_notes, odoo_known_values.ack_note; plan 261202-0025): undone first. The rules and
//        their history stay; the drafts (and with them the undo of earlier imports and edits), the catalog notes and the
//        Odoo acknowledgement notes are lost, so they need --force when there are any (the backup keeps them).
//   0001 (the rule tables and odoo_known_values; plan 261201): undone once 0002 is gone, for a build from before that plan.
// Run it again for the one before. Order of a rollback: stop web + worker → `npm run db:rollback-rules` WITH THIS BUILD →
// git revert. The new build re-applies a migration later as empty tables (0001 also seeds the rules again; its history is lost).
//
// Refused while the web app answers or a worker holds its lock (it is taken for the duration, so no worker starts
// meanwhile); refused unless `force` when a change set came from elsewhere than the Python sync, a seed or the app's
// own schema upgrade (such rules exist only in this database); after the cutover (the database is then the only copy
// of the rules; 0001 only) refused unless `force` AND an `npm run rules:export` file of the current rules version was given (its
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
export const DRAFTS_MIGRATION_TAG = '0002_rule_drafts_and_notes';
/** Children before parents: `rule_changes` references `rule_change_sets`. */
export const RULES_MIGRATION_TABLES = ['rule_changes', 'rule_change_sets', 'rule_product_types', 'rule_shared', 'odoo_known_values'] as const;
export const DRAFTS_MIGRATION_TABLES = ['rule_drafts', 'rule_catalog_notes'] as const;
const ACK_NOTE_COLUMN = 'odoo_known_values.ack_note';

export type RollbackResult =
  | { status: 'not-applied' }
  | { status: 'refused'; reason: string }
  | { status: 'rolled-back'; migration: string; backup: string; dropped: string[]; metaKeys: string[] };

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

interface Bundled {
  tag: string;
  idx: number;
  hash: string;
  folderMillis: number;
}

/** Index and hash/timestamp of a migration of this build, by tag; null when this build has none of that name. */
function bundledMigration(folder: string, tag: string): Bundled | null {
  const journal = JSON.parse(fs.readFileSync(path.join(folder, 'meta', '_journal.json'), 'utf8')) as { entries: { tag: string }[] };
  const idx = journal.entries.findIndex((e) => e.tag === tag);
  const files = readMigrationFiles({ migrationsFolder: folder });
  return idx < 0 || !files[idx] ? null : { tag, idx, hash: files[idx].hash, folderMillis: files[idx].folderMillis };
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

/** What only the 0002 tables hold (rows that dropping them loses), as a sentence part; '' when there is nothing. */
function draftsDataLost(h: Pick<DbHandle, 'sqlite'>): string {
  const n = (sql: string): number => (h.sqlite.prepare(sql).get() as { n: number }).n;
  const counts: [string, number][] = [
    ['applied rule_drafts', n("select count(*) as n from rule_drafts where status = 'applied'")],
    ['rule_catalog_notes', n('select count(*) as n from rule_catalog_notes')],
    [ACK_NOTE_COLUMN, n('select count(*) as n from odoo_known_values where ack_note is not null')],
  ];
  return counts.filter(([, c]) => c > 0).map(([name, c]) => `${name}: ${c}`).join(', ');
}

/** Why 0002 cannot be undone yet (rows only its tables hold, without --force), or null. */
function draftsRefusal(h: Pick<DbHandle, 'sqlite'>, opts: RollbackOptions): string | null {
  const lost = opts.force ? '' : draftsDataLost(h);
  return lost ? `rows that exist only in the migration 0002 tables would be lost (${lost}): run again with --force (the backup keeps them)` : null;
}

/** Why 0001 cannot be undone yet (rules that exist only here, the cutover export), or null. */
function rulesRefusal(h: Pick<DbHandle, 'sqlite' | 'db'>, opts: RollbackOptions): string | null {
  const foreign = foreignSources(h);
  if (!opts.force && foreign.length) {
    return (
      `change sets with source ${foreign.join(', ')} exist: those rules are only in this database and the seed cannot rebuild them. ` +
      'Export them first, or run again with --force'
    );
  }
  return opts.afterCutover ? afterCutoverRefusal(h, opts) : null;
}

/** Drop what 0001 created, its meta keys and its `__drizzle_migrations` row, in the caller's transaction. */
function dropRulesTables(h: Pick<DbHandle, 'sqlite'>): string[] {
  for (const table of RULES_MIGRATION_TABLES) h.sqlite.exec(`DROP TABLE IF EXISTS "${table}"`);
  const metaKeys = [...RULES_META_KEYS, ...ODOO_VALUES_META_KEYS];
  h.sqlite.prepare(`DELETE FROM meta WHERE key IN (${metaKeys.map(() => '?').join(', ')})`).run(...metaKeys);
  return metaKeys;
}

/** Drop what 0002 created, in the caller's transaction (the column goes, every row of the table keeps its other columns). */
function dropDraftsTables(h: Pick<DbHandle, 'sqlite'>): void {
  for (const table of DRAFTS_MIGRATION_TABLES) h.sqlite.exec(`DROP TABLE IF EXISTS "${table}"`);
  h.sqlite.exec('ALTER TABLE odoo_known_values DROP COLUMN ack_note');
}

export async function rollbackRulesMigration(h: DbHandle, opts: RollbackOptions): Promise<RollbackResult> {
  const refuse = (reason: string): RollbackResult => ({ status: 'refused', reason });
  const folder = opts.migrationsFolder ?? getMigrationsDir();
  const rules = bundledMigration(folder, RULES_MIGRATION_TAG);
  if (!rules) throw new Error(`this build has no migration ${RULES_MIGRATION_TAG} in ${folder}`);
  const drafts = bundledMigration(folder, DRAFTS_MIGRATION_TAG);
  const applied = appliedMigrations(h);
  if (applied.length <= rules.idx) return { status: 'not-applied' };
  // The latest rules migration this database has: 0002 when it is applied, else 0001.
  const target = drafts && applied.length > drafts.idx ? drafts : rules;
  if (applied.length > target.idx + 1) {
    return refuse(`${applied.length - target.idx - 1} migration(s) were applied after ${target.tag}: roll those back first`);
  }
  const row = applied[target.idx]!;
  if (row.hash !== target.hash || row.created_at !== target.folderMillis) {
    return refuse(`the applied migration #${target.idx} is not this build's ${target.tag} (other hash or timestamp)`);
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
    const isDrafts = target === drafts;
    const refusal = isDrafts ? draftsRefusal(h, opts) : rulesRefusal(h, opts);
    if (refusal) return refuse(refusal);
    const backup = backupDatabase(h.sqlite, { prefix: 'pre-rules-rollback', dir: path.join(path.dirname(h.file), 'backups'), keep: opts.backupKeep });
    let metaKeys: string[] = [];
    h.sqlite
      .transaction(() => {
        if (isDrafts) dropDraftsTables(h);
        else metaKeys = dropRulesTables(h);
        const gone = h.sqlite.prepare('DELETE FROM __drizzle_migrations WHERE created_at = ? AND hash = ?').run(target.folderMillis, target.hash);
        if (gone.changes !== 1) throw new Error(`expected to remove one ${target.tag} row from __drizzle_migrations, removed ${gone.changes}`);
      })
      .immediate();
    return { status: 'rolled-back', migration: target.tag, backup: backup.file, dropped: [...(isDrafts ? DRAFTS_MIGRATION_TABLES : RULES_MIGRATION_TABLES)], metaKeys };
  } finally {
    releaseWorkerLock(h.sqlite, token);
  }
}
