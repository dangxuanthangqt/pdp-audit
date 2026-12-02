// ensureRulesSeeded (since the cutover): an empty database gets rules/rules-seed.json as ONE `seed` change set; a
// database that holds rules is never touched, whatever the seed says; a seed that cannot be used is recorded once per
// fingerprint (sha of the seed + IMPORTER_VERSION) and not retried until it changes; a row of a newer app blocks.
// Two handles on one file seed once; a failure inside the write leaves nothing (one transaction); a full disk, an I/O
// error or a file that cannot be opened are worth retrying, never recorded as a failure.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { ensureRulesSeeded, isTransientImportError } from '@/lib/rules/import/ensure-rules-seeded';
import { seedIntoDatabase } from '@/lib/rules/import/seed-into-database';
import { readRulesSeed, RULES_SEED_FILE } from '@/lib/rules/import/rules-seed';
import { RULES_IMPORT_ERROR_META_KEY, RULES_IMPORT_FINGERPRINT_META_KEY } from '@/lib/rules/import/rules-import-status';
import { CURRENT_SCHEMA_VERSION } from '@/lib/rules/schema-upgrades/rule-schema-versions';
import { createDatabaseRuleSource } from '@/lib/rules/sources/database-rule-source';
import { useTempDb } from '../db/helpers/temp-db';
import { count, realModel, ruleTablesDump, rulesVersion, useRulesDb } from './rule-tables-test-db';

const AT = '2026-12-02T10:00:00';
const meta = (h: DbHandle, key: string) => (h.sqlite.prepare('select value from meta where key = ?').get(key) as { value: string } | undefined)?.value;
const sets = (h: DbHandle) => h.sqlite.prepare('select actor, source, reason, source_ref from rule_change_sets order by id').all();

describe('ensureRulesSeeded', () => {
  const open = useRulesDb();
  const roots: string[] = [];
  afterEach(() => roots.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
  /** A project root holding a copy of the seed (or the text given). */
  const project = (text?: string) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-seed-'));
    roots.push(d);
    fs.mkdirSync(path.join(d, 'rules'));
    fs.writeFileSync(path.join(d, RULES_SEED_FILE), text ?? fs.readFileSync(RULES_SEED_FILE));
    return d;
  };

  it('empty tables: one seed change set by app-startup, the seed model stored; then current, nothing written', () => {
    const h = open();
    const root = project();
    const seed = readRulesSeed(root);
    if ('issues' in seed) throw new Error('the seed does not read');
    expect(ensureRulesSeeded(h, { projectRoot: root, at: AT })).toEqual({ status: 'seeded', changeSetId: 1, changes: 80, rulesVersion: 1 });
    expect(sets(h)).toEqual([{ actor: 'app-startup', source: 'seed', reason: 'Khởi tạo từ bộ quy tắc gốc (cơ sở dữ liệu trống)', source_ref: seed.sha256 }]);
    expect([count(h, 'rule_product_types'), count(h, 'rule_shared'), meta(h, RULES_IMPORT_FINGERPRINT_META_KEY)]).toEqual([72, 8, seed.fingerprint]);
    expect(createDatabaseRuleSource(h).load().data).toEqual(seed.data);
    const tables = ruleTablesDump(h);
    expect(ensureRulesSeeded(h, { projectRoot: root })).toEqual({ status: 'current' });
    expect(ruleTablesDump(h)).toEqual(tables);
  });

  it('tables holding rules are never overwritten, even by another seed', () => {
    const h = open();
    const changed = realModel();
    changed.shared.thresholds.old_sku_max = 4000;
    applyRuleChangeSet(h, changed, { actor: 'test', source: 'seed', reason: 'test' });
    const tables = ruleTablesDump(h);
    expect(ensureRulesSeeded(h, { projectRoot: project() })).toEqual({ status: 'current' });
    expect(ruleTablesDump(h)).toEqual(tables);
  });

  it('a seed that is not a rules file, empty tables: RULES_EMPTY, recorded once; not retried until the seed changes', () => {
    const h = open();
    const root = project('{"format": "something else"}\n');
    const first = ensureRulesSeeded(h, { projectRoot: root, at: AT });
    expect(first).toMatchObject({ status: 'failed', importerRan: true, block: { code: 'RULES_EMPTY', technical: expect.stringMatching(/^Rules seed failed: RULE_FILE_INVALID /) } });
    const recorded = meta(h, RULES_IMPORT_ERROR_META_KEY);
    expect(JSON.parse(recorded!)).toMatchObject({ at: AT, fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/) });
    expect(ensureRulesSeeded(h, { projectRoot: root, at: '2026-12-03T10:00:00' })).toMatchObject({ status: 'failed', importerRan: false });
    expect([meta(h, RULES_IMPORT_ERROR_META_KEY), count(h, 'rule_change_sets')]).toEqual([recorded, 0]);
    fs.copyFileSync(RULES_SEED_FILE, path.join(root, RULES_SEED_FILE));
    expect(ensureRulesSeeded(h, { projectRoot: root })).toMatchObject({ status: 'seeded', changeSetId: 1 });
    expect(meta(h, RULES_IMPORT_ERROR_META_KEY)).toBeUndefined();
  });

  it('a missing seed and empty tables: failed RULES_EMPTY, nothing written', () => {
    const h = open();
    const root = project();
    fs.rmSync(path.join(root, RULES_SEED_FILE));
    expect(ensureRulesSeeded(h, { projectRoot: root })).toMatchObject({ status: 'failed', block: { code: 'RULES_EMPTY' } });
    expect(count(h, 'rule_change_sets')).toBe(0);
  });

  it('a row of a newer schema version: blocked, nothing written', () => {
    const h = open();
    expect(ensureRulesSeeded(h, { projectRoot: project() })).toMatchObject({ status: 'seeded' });
    h.sqlite.prepare('update rule_shared set schema_version = ? where name = ?').run(CURRENT_SCHEMA_VERSION.thresholds + 1, 'thresholds');
    const tables = ruleTablesDump(h);
    const res = ensureRulesSeeded(h, { projectRoot: project() });
    expect(res).toMatchObject({ status: 'blocked', issues: [{ code: 'RULE_SCHEMA_TOO_NEW', unit: 'shared/thresholds' }], block: { code: 'RULE_SCHEMA_TOO_NEW' } });
    expect([ruleTablesDump(h), rulesVersion(h)]).toEqual([tables, '1']);
  });

  const tempDb = useTempDb();

  it('two handles on one file: A seeds; B finds the rules (no second change set) and is current', () => {
    const file = path.join(tempDb.newDir(), 'app.db');
    const [a, b] = [tempDb.open(file), tempDb.open(file)];
    const root = project();
    expect(ensureRulesSeeded(a, { projectRoot: root })).toMatchObject({ status: 'seeded', changeSetId: 1 });
    expect(seedIntoDatabase(b, { projectRoot: root, actor: 'b' })).toMatchObject({ ok: true, changeSetId: null });
    expect(ensureRulesSeeded(b, { projectRoot: root })).toEqual({ status: 'current' });
    expect(count(b, 'rule_change_sets')).toBe(1);
  });

  it('a write that fails half way (the 40th product type) leaves nothing: one transaction', () => {
    const h = open();
    h.sqlite.exec(`CREATE TRIGGER abort_40th BEFORE INSERT ON rule_product_types
      WHEN (SELECT count(*) FROM rule_product_types) >= 39 BEGIN SELECT RAISE(ABORT, 'disk trouble'); END`);
    expect(ensureRulesSeeded(h, { projectRoot: project() })).toMatchObject({ status: 'failed', block: { code: 'RULES_EMPTY', technical: expect.stringContaining('disk trouble') } });
    expect(['rule_product_types', 'rule_shared', 'rule_change_sets', 'rule_changes'].map((t) => count(h, t))).toEqual([0, 0, 0, 0]);
    expect([rulesVersion(h), meta(h, RULES_IMPORT_FINGERPRINT_META_KEY)]).toEqual([undefined, undefined]);
  });

  it('a full disk, an I/O error, a file that cannot be opened, a busy database: retried, not a failure', () => {
    for (const code of ['SQLITE_FULL', 'SQLITE_IOERR', 'SQLITE_IOERR_WRITE', 'SQLITE_CANTOPEN', 'SQLITE_BUSY', 'EBUSY']) {
      expect(isTransientImportError(Object.assign(new Error(code), { code })), code).toBe(true);
    }
    for (const code of ['SQLITE_CONSTRAINT_TRIGGER', 'SQLITE_CORRUPT', 'ENOENT']) expect(isTransientImportError(Object.assign(new Error(code), { code })), code).toBe(false);
  });
});
