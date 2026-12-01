// GET /api/rules (DEVIATION 16): { rules: { version, lastChange, issues } } for the rules the app runs on. Every issue
// is keyed by its unit and path (no file path any more, so no Windows separator to normalise, review W8); the data
// status panel shows the same blocking issues as lines.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GET } from '@/app/api/rules/route';
import { getDbHandle } from '@/lib/db/client';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { setDefaultRuleSourceForTests } from '@/lib/rules/sources/default-rule-source';
import { ruleStatus } from '@/lib/views/data-status';
import { brokenThresholdsSource, importedModel } from '../../fixtures/rules-standard/broken-unit';
import { tmpPathFixture } from '../../helpers/memory-db';
import { importedRuleSource } from '../../helpers/use-imported-rule-source';

const tmp = tmpPathFixture();
beforeEach(() => void tmp.useAppDb());
afterEach(() => setDefaultRuleSourceForTests(importedRuleSource));

const list = async () => (await (await GET(new Request('http://127.0.0.1:3000/api/rules'), { params: Promise.resolve({}) })).json()) as {
  rules: { version: string; lastChange: { id: number; at: string; actor: string; source: string; reason: string | null } | null; issues: { severity: string; code: string; unit: string; path: string }[] };
};

describe('GET /api/rules', () => {
  it('the rules in use: version, the latest change set of the app database, no blocking issue', async () => {
    applyRuleChangeSet(getDbHandle(), importedModel(), { actor: 'tester', source: 'seed', reason: 'test', at: '2026-12-01T09:00:00' });
    const body = await list();
    expect(body.rules.version).toBe('1');
    expect(body.rules.lastChange).toEqual({ id: 1, at: '2026-12-01T09:00:00', actor: 'tester', source: 'seed', reason: 'test' });
    expect(body.rules.issues.filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('a broken unit: the issue names the unit and the field; the data status shows the same line', async () => {
    const source = brokenThresholdsSource();
    setDefaultRuleSourceForTests(() => source);
    const body = await list();
    expect(body.rules.lastChange).toBeNull();
    expect(body.rules.issues.filter((i) => i.severity === 'error')).toEqual([
      { severity: 'error', code: 'UNIT_SCHEMA_INVALID', unit: 'shared/thresholds', path: 'old_sku_max', message: 'Invalid input: expected number, received string' },
    ]);
    expect(ruleStatus(getDbHandle().db, loadAllRules())[0]!.error).toBe('shared/thresholds › old_sku_max: Invalid input: expected number, received string');
  });
});
