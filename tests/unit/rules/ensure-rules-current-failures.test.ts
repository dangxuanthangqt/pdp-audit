// ensureRulesCurrent when something goes wrong: the pre-write check refuses (nothing written, failure recorded), the
// fingerprint write fails inside the import transaction (no change set, old fingerprint kept), recording the failure
// itself fails (logged and said in the technical line), and transient trouble (database busy, a file denied) is never
// recorded and is retried by the next call. The stored failure text stays bounded.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { ensureRulesCurrent } from '@/lib/rules/import/ensure-rules-current';
import { boundedErrorText, recordImportError, RULES_IMPORT_ERROR_META_KEY, RULES_IMPORT_FINGERPRINT_META_KEY, writeMeta } from '@/lib/rules/import/rules-import-status';
import { blockingIssuesBeforeWrite } from '@/lib/rules/import/validate-before-write';
import { useTempDb } from '../db/helpers/temp-db';
import { count, ruleTablesDump, useRulesDb } from './rule-tables-test-db';
import { editFile, useTempRulesProject } from './rules-import-temp-project';

vi.mock('@/lib/rules/import/validate-before-write', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/rules/import/validate-before-write')>();
  return { ...real, blockingIssuesBeforeWrite: vi.fn(real.blockingIssuesBeforeWrite) };
});
vi.mock('@/lib/rules/import/rules-import-status', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/rules/import/rules-import-status')>();
  return { ...real, writeMeta: vi.fn(real.writeMeta), recordImportError: vi.fn(real.recordImportError) };
});

const meta = (h: DbHandle, key: string) => (h.sqlite.prepare('select value from meta where key = ?').get(key) as { value: string } | undefined)?.value;
const canDropRead = process.platform !== 'win32' && process.getuid?.() !== 0;

describe('ensureRulesCurrent failures', () => {
  const open = useRulesDb();
  const temp = useTempRulesProject();
  const tempDb = useTempDb();
  afterEach(() => vi.restoreAllMocks());
  const started = () => {
    const h = open();
    const root = temp.project();
    expect(ensureRulesCurrent(h, { projectRoot: root })).toMatchObject({ status: 'imported', changeSetId: 1 });
    editFile(path.join(root, 'config/settings.yaml'), 'old_sku_max: 5000', 'old_sku_max: 4000');
    return { h, root };
  };

  it('the pre-write check refuses: nothing written, RULES_STALE, the failure recorded with the blocking issue', () => {
    const { h, root } = started();
    const issue = { severity: 'error', code: 'UNKNOWN_PATTERN_SET', unit: 'product-types/lovepop-card', path: 'name.pattern_set', message: 'no pattern set "x"' } as const;
    vi.mocked(blockingIssuesBeforeWrite).mockReturnValueOnce([issue]);
    const tables = ruleTablesDump(h);
    expect(ensureRulesCurrent(h, { projectRoot: root })).toMatchObject({ status: 'failed', importerRan: true, block: { code: 'RULES_STALE' } });
    expect(ruleTablesDump(h)).toEqual(tables);
    expect(JSON.parse(meta(h, RULES_IMPORT_ERROR_META_KEY)!).message).toBe('UNKNOWN_PATTERN_SET product-types/lovepop-card › name.pattern_set: no pattern set "x"');
  });

  it('the fingerprint write fails inside the import transaction: no change set, the old fingerprint kept', () => {
    const { h, root } = started();
    const fingerprint = meta(h, RULES_IMPORT_FINGERPRINT_META_KEY);
    vi.mocked(writeMeta).mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    expect(ensureRulesCurrent(h, { projectRoot: root })).toMatchObject({ status: 'failed', block: { technical: expect.stringContaining('disk full') } });
    expect([count(h, 'rule_change_sets'), meta(h, RULES_IMPORT_FINGERPRINT_META_KEY)]).toEqual([1, fingerprint]);
  });

  it('recording the failure fails too: logged, said in the technical line, still a failed result', () => {
    const { h, root } = started();
    editFile(path.join(root, 'config/settings.yaml'), 'old_sku_max: 4000', 'old_sku_max: [4000');
    vi.mocked(recordImportError).mockImplementationOnce(() => {
      throw new Error('disk I/O error');
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const res = ensureRulesCurrent(h, { projectRoot: root });
    expect(res).toMatchObject({ status: 'failed', block: { code: 'RULES_STALE', technical: expect.stringContaining('(the failure could not be recorded: disk I/O error)') } });
    expect(warn).toHaveBeenCalledWith('[rules-import] could not record the rules import failure: disk I/O error');
    expect(meta(h, RULES_IMPORT_ERROR_META_KEY)).toBeUndefined();
  });

  it('the database is busy (another writer holds the lock): retry, nothing recorded; the next call imports', () => {
    const file = path.join(tempDb.newDir(), 'app.db');
    const h = tempDb.open(file);
    const other = tempDb.open(file);
    h.sqlite.pragma('busy_timeout = 0');
    other.sqlite.prepare('begin immediate').run();
    const res = ensureRulesCurrent(h, { projectRoot: temp.project() });
    other.sqlite.prepare('rollback').run();
    expect(res).toMatchObject({ status: 'retry', block: { code: 'RULES_EMPTY', technical: expect.stringContaining('database is locked') } });
    expect([meta(h, RULES_IMPORT_ERROR_META_KEY), count(h, 'rule_change_sets')]).toEqual([undefined, 0]);
    expect(ensureRulesCurrent(h, { projectRoot: temp.project() })).toMatchObject({ status: 'imported', changeSetId: 1 });
  });

  it.runIf(canDropRead)('a copy that cannot be read for now (EACCES): retry, nothing recorded; readable again → imported', () => {
    const { h, root } = started();
    const copy = path.join(root, 'config/settings.yaml');
    fs.chmodSync(copy, 0o000);
    expect(ensureRulesCurrent(h, { projectRoot: root })).toMatchObject({ status: 'retry', block: { code: 'RULES_STALE' } });
    expect(meta(h, RULES_IMPORT_ERROR_META_KEY)).toBeUndefined();
    fs.chmodSync(copy, 0o644);
    expect(ensureRulesCurrent(h, { projectRoot: root })).toMatchObject({ status: 'imported', changeSetId: 2, changes: 1 });
  });

  it('a stored failure stays short: 10 problem lines, then how many more, at most 2000 characters', () => {
    const lines = Array.from({ length: 25 }, (_, i) => `ERROR ${i}`);
    expect(boundedErrorText(lines)).toBe(`${lines.slice(0, 10).join('; ')}; and 15 more`);
    expect(boundedErrorText(['x'.repeat(5000)])).toHaveLength(2000);
  });
});
