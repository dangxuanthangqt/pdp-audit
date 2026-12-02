// Migration 0002 (rule_drafts, rule_catalog_notes, odoo_known_values.ack_note) on a database that already holds data
// (made by a build that knows 0000 and 0001), and its rollback through `db:rollback-rules`: a `pre-migrate-*` backup
// first, the two tables created empty and the column added NULL, every other table byte for byte; the rollback drops
// exactly those two tables and the column, keeps every row of the other tables, and the build before 0002 opens the
// database again; the app re-applies 0002 afterwards.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { recordOdooValueSightings } from '@/lib/db/schema/odoo-known-values';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { rollbackRulesMigration } from '@/lib/rules/history/rollback-rules-migration';
import { realModel } from '../rules/rule-tables-test-db';
import { migrationsUpTo, oldTablesFingerprint, seedOldTables, tableNames } from './helpers/rules-migration-fixtures';
import { useTempDb } from './helpers/temp-db';

const notRunning = async () => false;
const ODOO_COLUMNS =
  'field, value, status, first_seen_at, last_seen_at, first_seen_source, last_seen_source, product_count, acknowledged_at, acknowledged_by, ack_source';
const columnsOf = (h: DbHandle, table: string): string[] => (h.sqlite.pragma(`table_info("${table}")`) as { name: string }[]).map((c) => c.name);

/** Rows of every table 0001 made (odoo_known_values without the column 0002 adds), in insertion order. */
function rulesTablesRows(h: DbHandle): unknown[] {
  const own = ['rule_change_sets', 'rule_changes', 'rule_product_types', 'rule_shared'].map((t) => h.sqlite.prepare(`select * from "${t}" order by rowid`).all());
  return [...own, h.sqlite.prepare(`select ${ODOO_COLUMNS} from odoo_known_values order by rowid`).all(), h.sqlite.prepare("select key, value from meta where key = 'rules_version'").all()];
}

describe('migration 0002 and its rollback', () => {
  const temp = useTempDb();

  /** A database file made and filled by the build before 0002: old data, the rules and their history, Odoo values. */
  function before0002(): { file: string; old: ReturnType<typeof oldTablesFingerprint>; rules: unknown[] } {
    const file = path.join(temp.newDir(), 'pdp-audit.db');
    const h = openDatabase(file, { migrate: false });
    runMigrations(h, migrationsUpTo(temp.newDir(), 1));
    seedOldTables(h);
    applyRuleChangeSet(h, realModel(), { actor: 'tester', source: 'python-sync' });
    recordOdooValueSightings(h.sqlite, [{ field: 'license_name', value: 'Bluey', productCount: 3 }, { field: 'license_name', value: 'Moose', productCount: 1 }], { at: '2026-12-01T10:00:00', source: 'x.xlsx' });
    const state = { file, old: oldTablesFingerprint(h), rules: rulesTablesRows(h) };
    closeHandle(h);
    return state;
  }
  const backups = (file: string) => (fs.existsSync(path.join(path.dirname(file), 'backups')) ? fs.readdirSync(path.join(path.dirname(file), 'backups')).sort() : []);
  const appliedCount = (h: DbHandle) => (h.sqlite.prepare('select count(*) as n from __drizzle_migrations').get() as { n: number }).n;

  it('on a database with data: backup first, two empty tables, a NULL column, every other row untouched; a second open does nothing', () => {
    const { file, old, rules } = before0002();
    const h = temp.open(file);
    expect(backups(file)).toEqual([expect.stringMatching(/^pre-migrate-.*\.db$/)]);
    expect(tableNames(h)).toEqual(expect.arrayContaining(['rule_drafts', 'rule_catalog_notes']));
    for (const t of ['rule_drafts', 'rule_catalog_notes']) expect(h.sqlite.prepare(`select count(*) as n from "${t}"`).get(), t).toEqual({ n: 0 });
    expect(columnsOf(h, 'odoo_known_values')).toContain('ack_note');
    expect(h.sqlite.prepare('select count(*) as n from odoo_known_values where ack_note is null').get()).toEqual({ n: 2 });
    expect(oldTablesFingerprint(h)).toEqual(old);
    expect(rulesTablesRows(h)).toEqual(rules);
    expect(h.sqlite.pragma('integrity_check', { simple: true })).toBe('ok');
    expect(h.sqlite.pragma('foreign_key_check')).toEqual([]);
    expect(appliedCount(h)).toBe(3);
    closeHandle(h);
    const again = temp.open(file);
    expect(appliedCount(again)).toBe(3);
    expect(backups(file)).toHaveLength(1);
  });

  it('the new tables have the columns the editing code reads', () => {
    const h = temp.open(path.join(temp.newDir(), 'new.db'));
    expect(columnsOf(h, 'rule_drafts')).toEqual([
      'id', 'created_at', 'kind', 'actor', 'base_version', 'candidate_json', 'file_name', 'file_sha256', 'undo_of_set_id', 'impact_job_id',
      'impact_json', 'status', 'applied_change_set_id', 'before_units_json', 'after_units_json', 'ack_odoo_json',
    ]);
    expect(columnsOf(h, 'rule_catalog_notes')).toEqual(['rule_id', 'note', 'decision_json', 'updated_at', 'updated_by']);
  });

  it('rollback: drops the two tables and the column, keeps every other row; the build before 0002 opens it; the app re-applies 0002', async () => {
    const { file, old, rules } = before0002();
    const h = temp.open(file);
    const res = await rollbackRulesMigration(h, { isWebRunning: notRunning });
    expect(res).toMatchObject({ status: 'rolled-back', migration: '0002_rule_drafts_and_notes', dropped: ['rule_drafts', 'rule_catalog_notes'], metaKeys: [] });
    expect(backups(file).filter((f) => f.startsWith('pre-rules-rollback-'))).toHaveLength(1);
    expect(tableNames(h)).not.toContain('rule_drafts');
    expect(tableNames(h)).not.toContain('rule_catalog_notes');
    expect(columnsOf(h, 'odoo_known_values')).not.toContain('ack_note');
    expect(appliedCount(h)).toBe(2);
    expect(oldTablesFingerprint(h)).toEqual(old);
    expect(rulesTablesRows(h)).toEqual(rules);
    expect(h.sqlite.pragma('integrity_check', { simple: true })).toBe('ok');
    closeHandle(h);
    const previous = temp.adopt(openDatabase(file, { migrate: false }));
    expect(() => runMigrations(previous, migrationsUpTo(temp.newDir(), 1))).not.toThrow(); // the build before 0002 opens it
    closeHandle(previous);
    // The migration backup is named by the second and the process: a restart in the same second would reuse the name.
    for (const f of backups(file).filter((b) => b.startsWith('pre-migrate-'))) fs.rmSync(path.join(path.dirname(file), 'backups', f));
    const again = temp.open(file); // the current build re-applies 0002
    expect(appliedCount(again)).toBe(3);
    expect(columnsOf(again, 'odoo_known_values')).toContain('ack_note');
    expect(rulesTablesRows(again)).toEqual(rules);
  });

  it('rollback twice: the second run undoes 0001 (the rules tables), as before', async () => {
    const { file } = before0002();
    const h = temp.open(file);
    expect(await rollbackRulesMigration(h, { isWebRunning: notRunning })).toMatchObject({ status: 'rolled-back', migration: '0002_rule_drafts_and_notes' });
    expect(await rollbackRulesMigration(h, { isWebRunning: notRunning })).toMatchObject({ status: 'rolled-back', migration: '0001_rules_tables' });
    expect(appliedCount(h)).toBe(1);
  });

  it('refused (unless --force) when it would delete something a person wrote: an applied draft, a catalog note, an Odoo acknowledgement note', async () => {
    const { file } = before0002();
    const h = temp.open(file);
    const refused = { status: 'refused', reason: expect.stringMatching(/--force/) };
    h.sqlite.prepare("insert into rule_catalog_notes(rule_id, note, updated_at, updated_by) values ('R1', 'n', 't', 'Vi')").run();
    expect(await rollbackRulesMigration(h, { isWebRunning: notRunning })).toMatchObject({ ...refused, reason: expect.stringMatching(/rule_catalog_notes: 1.*--force/s) });
    h.sqlite.prepare('delete from rule_catalog_notes').run();
    h.sqlite.prepare("update odoo_known_values set ack_note = 'ok' where value = 'Bluey'").run();
    expect(await rollbackRulesMigration(h, { isWebRunning: notRunning })).toMatchObject({ ...refused, reason: expect.stringMatching(/odoo_known_values\.ack_note: 1.*--force/s) });
    h.sqlite.prepare('update odoo_known_values set ack_note = null').run();
    h.sqlite
      .prepare("insert into rule_drafts(created_at, kind, actor, base_version, candidate_json, status) values ('t', 'ui', 'Vi', 1, '{}', 'applied')")
      .run();
    expect(await rollbackRulesMigration(h, { isWebRunning: notRunning })).toMatchObject({ ...refused, reason: expect.stringMatching(/applied rule_drafts: 1.*--force/s) });
    expect(tableNames(h)).toContain('rule_drafts');
    expect(backups(file).filter((f) => f.startsWith('pre-rules-rollback-'))).toEqual([]);
    expect(await rollbackRulesMigration(h, { isWebRunning: notRunning, force: true })).toMatchObject({ status: 'rolled-back', migration: '0002_rule_drafts_and_notes' });
  });

  it('open or discarded drafts alone do not block the rollback', async () => {
    const { file } = before0002();
    const h = temp.open(file);
    h.sqlite.prepare("insert into rule_drafts(created_at, kind, actor, base_version, candidate_json, status) values ('t', 'ui', 'Vi', 1, '{}', 'open'), ('t', 'ui', 'Vi', 1, '{}', 'discarded')").run();
    expect(await rollbackRulesMigration(h, { isWebRunning: notRunning })).toMatchObject({ status: 'rolled-back', migration: '0002_rule_drafts_and_notes' });
  });
});
