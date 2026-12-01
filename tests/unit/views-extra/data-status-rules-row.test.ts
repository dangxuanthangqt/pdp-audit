// The rules part of the data status (DEVIATION 16): one row "Quy tắc (CSDL)" with the rules version, the time of the
// last change set and the error lines of every broken unit (instead of Python's list of rule files); a second row,
// never an error, while the retired PDP_COLLECTION_CHILDREN_FILE is still set.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeHandle, type DbHandle } from '@/lib/db/client';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { ruleStatus } from '@/lib/views/data-status';
import { DataStatus } from '@/lib/views/types';
import { brokenSource, brokenThresholdsSource, importedModel } from '../../fixtures/rules-standard/broken-unit';
import { openMemoryDb } from '../../helpers/memory-db';

let h: DbHandle;
afterEach(() => {
  closeHandle(h);
  vi.unstubAllEnvs();
});

describe('ruleStatus', () => {
  it('the rules in use: version, no change set yet, no error', () => {
    h = openMemoryDb();
    const rows = ruleStatus(h.db, loadAllRules());
    expect(rows).toEqual([{ name: 'Quy tắc (CSDL) · phiên bản 1', modified: '' }]); // the test source
    expect(DataStatus.shape.rules.parse(rows)).toEqual(rows);
  });

  it('the last change set in local minutes, and the error lines of every broken unit', () => {
    h = openMemoryDb();
    applyRuleChangeSet(h, importedModel(), { actor: 'tester', source: 'seed', at: '2026-11-30T10:05:42' });
    expect(ruleStatus(h.db, loadAllRules({ source: brokenThresholdsSource() }))).toEqual([{
      name: 'Quy tắc (CSDL) · phiên bản 1',
      modified: '2026-11-30T10:05',
      error: 'shared/thresholds › old_sku_max: Invalid input: expected number, received string',
    }]);
    const both = brokenSource((raw) => {
      (raw.shared.thresholds as Record<string, unknown>).old_sku_max = 'x';
      (raw.shared.seasons as Record<string, unknown>).occasions = 'none';
    });
    const [row, ...rest] = ruleStatus(h.db, loadAllRules({ source: both }));
    expect(rest).toEqual([]);
    expect(row!.error!.split('\n').map((l) => l.split(' › ')[0])).toEqual(['shared/thresholds', 'shared/seasons']);
  });

  it('PDP_COLLECTION_CHILDREN_FILE still set: a second row says it does nothing any more, without an error', () => {
    h = openMemoryDb();
    vi.stubEnv('PDP_COLLECTION_CHILDREN_FILE', 'config/collection_children.yaml');
    expect(ruleStatus(h.db, loadAllRules())).toEqual([
      { name: 'Quy tắc (CSDL) · phiên bản 1', modified: '' },
      { name: 'PDP_COLLECTION_CHILDREN_FILE: biến này không còn tác dụng; danh sách bộ sưu tập con nằm trong CSDL', modified: '' },
    ]);
    vi.stubEnv('PDP_COLLECTION_CHILDREN_FILE', '  ');
    expect(ruleStatus(h.db, loadAllRules())).toHaveLength(1);
  });
});
