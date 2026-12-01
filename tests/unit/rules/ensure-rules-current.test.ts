// ensureRulesCurrent: the database follows the Python copies until the cutover. It imports when the tables are empty
// or the fingerprint (9 copies + annotations + IMPORTER_VERSION) changed, records a failure once per fingerprint and
// then blocks checks (RULES_STALE / RULES_EMPTY) without retrying, never overwrites a change made in the app, and
// imports nothing over rows of a newer schema version.
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { RULES_META_KEYS } from '@/lib/db/schema/rules';
import { enqueueUnique } from '@/lib/jobs/enqueue';
import { ensureRulesCurrent } from '@/lib/rules/import/ensure-rules-current';
import { importRulesFromPythonCopies } from '@/lib/rules/import/import-rules-from-python-copies';
import { rulesImportInputs } from '@/lib/rules/import/rules-import-fingerprint';
import { RULES_IMPORT_ERROR_META_KEY, RULES_IMPORT_FINGERPRINT_META_KEY, rulesImportBlockIssue } from '@/lib/rules/import/rules-import-status';
import { ensureRulesOnce, resetRulesImportState, rulesImportIssue } from '@/lib/rules/app-rule-source';
import { createDatabaseRuleSource } from '@/lib/rules/sources/database-rule-source';
import { setDefaultRuleSourceForTests } from '@/lib/rules/sources/default-rule-source';
import { CURRENT_SCHEMA_VERSION } from '@/lib/rules/schema-upgrades/rule-schema-versions';
import { changeRows, count, rulesVersion, ruleTablesDump, useRulesDb } from './rule-tables-test-db';
import { importedRuleSource } from '../../helpers/use-imported-rule-source';
import { editFile, useTempRulesProject } from './rules-import-temp-project';

vi.mock('@/lib/rules/import/import-rules-from-python-copies', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/rules/import/import-rules-from-python-copies')>();
  return { ...real, importRulesFromPythonCopies: vi.fn(real.importRulesFromPythonCopies) };
});

const AT = '2026-12-01T10:00:00';
const meta = (h: DbHandle, key: string) => (h.sqlite.prepare('select value from meta where key = ?').get(key) as { value: string } | undefined)?.value;
const sets = (h: DbHandle) => h.sqlite.prepare('select actor, source, reason from rule_change_sets order by id').all();
const importerCalls = () => vi.mocked(importRulesFromPythonCopies).mock.calls.length;

describe('ensureRulesCurrent', () => {
  const open = useRulesDb();
  const temp = useTempRulesProject();
  const start = () => {
    const h = open();
    const root = temp.project();
    expect(ensureRulesCurrent(h, { projectRoot: root, at: AT })).toMatchObject({ status: 'imported', changeSetId: 1, changes: 80 });
    return { h, root, file: (rel: string) => path.join(root, rel) };
  };

  it('empty tables: imports one python-sync change set by app-startup and keeps the fingerprint; then current, importer not run', () => {
    const { h, root } = start();
    expect(sets(h)).toEqual([{ actor: 'app-startup', source: 'python-sync', reason: 'Đồng bộ từ file gốc (tự nhập khi file gốc đổi)' }]);
    expect([count(h, 'rule_product_types'), count(h, 'rule_shared'), meta(h, RULES_IMPORT_FINGERPRINT_META_KEY)?.length]).toEqual([72, 8, 64]);
    const calls = importerCalls();
    expect(ensureRulesCurrent(h, { projectRoot: root })).toEqual({ status: 'current' });
    expect(importerCalls()).toBe(calls);
  });

  it('an annotation edited → imported again (one change); a comment-only edit of a copy → no change set, new fingerprint', () => {
    const { h, root, file } = start();
    editFile(file('rules-sync/annotations.yaml'), 'note: non-license 12-pack $49 added by Vi }', 'note: non-license 12-pack $49 confirmed by Vi }');
    expect(ensureRulesCurrent(h, { projectRoot: root })).toMatchObject({ status: 'imported', changeSetId: 2, changes: 1 });
    expect(changeRows(h, 2).map((c) => [c.unit, c.path])).toEqual([['product-types/paperpop-card-pack', 'price.by_pack_size[size=12].decision.note']]);
    const before = meta(h, RULES_IMPORT_FINGERPRINT_META_KEY);
    editFile(file('config/settings.yaml'), '# Tunable thresholds', '# Tunable thresholds (comment edited)');
    expect(ensureRulesCurrent(h, { projectRoot: root })).toEqual({ status: 'imported', changeSetId: null, changes: 0, rulesVersion: 2 });
    expect([count(h, 'rule_change_sets'), meta(h, RULES_IMPORT_FINGERPRINT_META_KEY) !== before]).toEqual([2, true]);
  });

  it('IMPORTER_VERSION bumped → the importer runs again (same rules: no change set, new fingerprint)', async () => {
    const { h, root } = start();
    const before = meta(h, RULES_IMPORT_FINGERPRINT_META_KEY);
    vi.resetModules();
    vi.doMock('@/lib/rules/import/importer-version', () => ({ IMPORTER_VERSION: 1_000 }));
    const bumped = await import('@/lib/rules/import/ensure-rules-current');
    expect(bumped.ensureRulesCurrent(h, { projectRoot: root })).toMatchObject({ status: 'imported', changeSetId: null });
    expect(meta(h, RULES_IMPORT_FINGERPRINT_META_KEY)).not.toBe(before);
    vi.doUnmock('@/lib/rules/import/importer-version');
  });

  it('a unit schema version bumped → another fingerprint (the rules are imported again)', async () => {
    const root = temp.project();
    const before = rulesImportInputs(root);
    vi.resetModules();
    vi.doMock('@/lib/rules/schema-upgrades/rule-schema-versions', async (importOriginal) => {
      const real = await importOriginal<typeof import('@/lib/rules/schema-upgrades/rule-schema-versions')>();
      return { ...real, CURRENT_SCHEMA_VERSION: { ...real.CURRENT_SCHEMA_VERSION, thresholds: real.CURRENT_SCHEMA_VERSION.thresholds + 1 } };
    });
    const bumped = await import('@/lib/rules/import/rules-import-fingerprint');
    const after = bumped.rulesImportInputs(root);
    expect([after.sourceRef === before.sourceRef, after.fingerprint === before.fingerprint]).toEqual([true, false]);
    vi.doUnmock('@/lib/rules/schema-upgrades/rule-schema-versions');
  });

  it('a broken copy over existing rules: nothing written, one recorded error, RULES_STALE blocks checks; no retry for that fingerprint', () => {
    const { h, root, file } = start();
    editFile(file('config/settings.yaml'), 'old_sku_max: 5000', 'old_sku_max: [5000');
    const tables = ruleTablesDump(h);
    const res = ensureRulesCurrent(h, { projectRoot: root, at: '2026-12-02T08:00:00' });
    expect(res).toMatchObject({ status: 'failed', importerRan: true, block: { code: 'RULES_STALE' } });
    if (res.status !== 'failed') return;
    expect(res.block.message).toBe(
      'Bản cập nhật quy tắc mới không nạp được nên tạm dừng kiểm tra để tránh chấm theo quy tắc cũ. Quy tắc đang dùng vẫn xem được ở trang Quy tắc. Hãy báo lập trình viên (gửi kèm dòng lỗi bên dưới); nếu cần dùng ngay, khôi phục bản sao lưu mới nhất trong `data\\backups` theo hướng dẫn.',
    );
    expect(res.block.technical).toMatch(/^Rules import failed: SOURCE_COPY_INVALID config\/settings\.yaml: .*\(developer: fix it, then run npm run rules:sync\)$/s);
    expect(ruleTablesDump(h)).toEqual(tables);
    const recorded = meta(h, RULES_IMPORT_ERROR_META_KEY);
    expect(JSON.parse(recorded!)).toMatchObject({ at: '2026-12-02T08:00:00', fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/) });
    // Phase 06: the process keeps this block and loadAllRules() reports it; a checking job is then refused (enqueue's guard).
    resetRulesImportState();
    expect(ensureRulesOnce(h, () => undefined, { projectRoot: root, at: '2026-12-02T08:00:00' })).toMatchObject({ status: 'failed', importerRan: false });
    expect(rulesImportIssue()).toEqual(rulesImportBlockIssue(res.block));
    setDefaultRuleSourceForTests(() => createDatabaseRuleSource(h));
    try {
      const blocked = enqueueUnique(h as DbHandle, 'scan', { handle: 'x' });
      expect(blocked).toMatchObject({ status: 'rules-invalid', errors: [expect.stringContaining('tạm dừng kiểm tra'), expect.stringMatching(/^Rules import failed: /)] });
    } finally {
      setDefaultRuleSourceForTests(importedRuleSource);
      resetRulesImportState();
    }
    const calls = importerCalls();
    expect(ensureRulesCurrent(h, { projectRoot: root, at: '2026-12-03T08:00:00' })).toMatchObject({ status: 'failed', importerRan: false, block: { code: 'RULES_STALE' } });
    expect([importerCalls(), meta(h, RULES_IMPORT_ERROR_META_KEY)]).toEqual([calls, recorded]);
  });

  it('fixed copies (new fingerprint) import again and clear the recorded error', () => {
    const { h, root, file } = start();
    editFile(file('config/settings.yaml'), 'old_sku_max: 5000', 'old_sku_max: [5000');
    ensureRulesCurrent(h, { projectRoot: root });
    editFile(file('config/settings.yaml'), 'old_sku_max: [5000', 'old_sku_max: 4000');
    expect(ensureRulesCurrent(h, { projectRoot: root })).toMatchObject({ status: 'imported', changeSetId: 2, changes: 1 });
    expect(meta(h, RULES_IMPORT_ERROR_META_KEY)).toBeUndefined();
  });

  it('a broken copy and empty tables: RULES_EMPTY with its message', () => {
    const h = open();
    const root = temp.project();
    editFile(path.join(root, 'rules/naming_rules.yaml'), 'configurations:', 'configurations: [');
    const res = ensureRulesCurrent(h, { projectRoot: root });
    expect(res).toMatchObject({ status: 'failed', block: { code: 'RULES_EMPTY', message: 'Chưa có quy tắc trong cơ sở dữ liệu. Hãy báo lập trình viên hoặc khôi phục bản sao lưu mới nhất.' } });
    expect(count(h, 'rule_change_sets')).toBe(0);
  });

  it('the latest change set made in the app (source ui) is never overwritten: RULES_STALE', () => {
    const { h, root, file } = start();
    h.sqlite.prepare("insert into rule_change_sets(at, actor, source) values ('2026-12-02T00:00:00', 'Vi', 'ui')").run();
    editFile(file('config/settings.yaml'), 'old_sku_max: 5000', 'old_sku_max: 4000');
    const tables = ruleTablesDump(h);
    const res = ensureRulesCurrent(h, { projectRoot: root });
    expect(res).toMatchObject({ status: 'failed', block: { code: 'RULES_STALE', technical: expect.stringContaining('RULES_IMPORT_OVERWRITE_REFUSED') } });
    if (res.status === 'failed') expect(res.block.technical).toContain('npm run rules:sync -- --overwrite-app-changes');
    expect(ruleTablesDump(h)).toEqual(tables);
  });

  it('a schema upgrade change set after the last sync does not block: changed copies still import', () => {
    const { h, root, file } = start();
    h.sqlite.prepare("insert into rule_change_sets(at, actor, source) values ('2026-12-02T00:00:00', 'app', 'upgrade')").run();
    editFile(file('config/settings.yaml'), 'old_sku_max: 5000', 'old_sku_max: 4000');
    expect(ensureRulesCurrent(h, { projectRoot: root })).toMatchObject({ status: 'imported', changeSetId: 3, changes: 1 });
  });

  it('a row of a newer schema version: blocked, nothing written (no import over it)', () => {
    const { h, root, file } = start();
    h.sqlite.prepare('update rule_shared set schema_version = ? where name = ?').run(CURRENT_SCHEMA_VERSION.thresholds + 1, 'thresholds');
    editFile(file('config/settings.yaml'), 'old_sku_max: 5000', 'old_sku_max: 4000');
    const tables = ruleTablesDump(h);
    const res = ensureRulesCurrent(h, { projectRoot: root });
    expect(res).toMatchObject({ status: 'blocked', issues: [{ code: 'RULE_SCHEMA_TOO_NEW', unit: 'shared/thresholds' }], block: { code: 'RULE_SCHEMA_TOO_NEW' } });
    if (res.status !== 'blocked') return;
    expect(res.block.message).toBe(
      'Quy tắc trong cơ sở dữ liệu do một bản app mới hơn ghi nên bản app này không đọc được; tạm dừng kiểm tra để tránh chấm sai. Hãy báo lập trình viên (gửi kèm dòng lỗi bên dưới) để cài bản app mới hơn, hoặc khôi phục bản sao lưu do chính bản app này tạo.',
    );
    expect(res.block.technical).toMatch(/^Stored rules were written by a newer app, nothing was imported over them: RULE_SCHEMA_TOO_NEW shared\/thresholds: /);
    expect([ruleTablesDump(h), rulesVersion(h), meta(h, RULES_IMPORT_ERROR_META_KEY)]).toEqual([tables, '1', undefined]);
  });

  it('db:rollback-rules removes both import meta keys', () => {
    expect(RULES_META_KEYS).toEqual(expect.arrayContaining([RULES_IMPORT_FINGERPRINT_META_KEY, RULES_IMPORT_ERROR_META_KEY]));
  });
});
