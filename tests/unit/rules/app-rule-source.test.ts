// The app's default rule source (phase 06): the process database, filled from rules/rules-seed.json when empty, ONCE
// per process and database (ensureRulesSeeded) — again only after a transient `retry`, or after a block once the rules
// version moved. The retired PDP_COLLECTION_CHILDREN_FILE is logged once while it is still set.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDbHandle } from '@/lib/db/client';
import { appRuleSource, ensureRulesOnce, resetRulesImportState, RETRY_BACKOFF_MS, rulesImportIssue } from '@/lib/rules/app-rule-source';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { ensureRulesSeeded } from '@/lib/rules/import/ensure-rules-seeded';
import { rulesImportBlock } from '@/lib/rules/import/rules-import-status';
import { RETIRED_CHILDREN_ENV, warnRetiredChildrenEnvOnce } from '@/lib/rules/retired-children-env';
import { importedModel } from '../../fixtures/rules-standard/broken-unit';
import { scalar, tmpPathFixture } from '../../helpers/memory-db';

vi.mock('@/lib/rules/import/ensure-rules-seeded', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/rules/import/ensure-rules-seeded')>();
  return { ...real, ensureRulesSeeded: vi.fn(real.ensureRulesSeeded) };
});

const tmp = tmpPathFixture();
const ensureCalls = () => vi.mocked(ensureRulesSeeded).mock.calls.length;
beforeEach(() => {
  resetRulesImportState();
  vi.mocked(ensureRulesSeeded).mockClear();
});
afterEach(() => vi.unstubAllEnvs());

describe('appRuleSource', () => {
  it('seeds the empty process database on first use, once (one seed change set)', () => {
    tmp.useAppDb();
    const log: string[] = [];
    const h = getDbHandle();
    expect(ensureRulesOnce(h, (l) => log.push(l))).toMatchObject({ status: 'seeded', changes: 80 });
    const source = appRuleSource();
    expect([source.kind, source.signature(), source.load().issues.filter((i) => i.severity === 'error')]).toEqual(['database', '1', []]);
    expect([scalar(h, 'select count(*) from rule_product_types'), scalar(h, "select count(*) from rule_change_sets where source = 'seed'")]).toEqual([72, 1]);
    expect([ensureCalls(), log]).toEqual([1, [expect.stringMatching(/^\[rules\] empty rules filled from rules\/rules-seed\.json: 80 change\(s\)/)]]);
    expect(rulesImportIssue()).toBeNull();
  });
});

describe('ensureRulesOnce', () => {
  const blocked = { status: 'failed', block: rulesImportBlock('RULES_STALE', 'UNIT_SCHEMA_INVALID shared/seasons: cannot be upgraded'), importerRan: true } as const;

  it('a block is kept (and shown as a whole-rules issue) until the rules version moves; then it runs again', () => {
    tmp.useAppDb();
    const h = getDbHandle();
    vi.mocked(ensureRulesSeeded).mockReturnValueOnce(blocked);
    expect(ensureRulesOnce(h, () => undefined)).toBe(blocked);
    expect(rulesImportIssue()).toMatchObject({ code: 'RULES_STALE', unit: 'rules', severity: 'error' });
    expect(ensureRulesOnce(h, () => undefined)).toBe(blocked);
    expect(ensureCalls()).toBe(1);
    applyRuleChangeSet(h, importedModel(), { actor: 'developer', source: 'seed' }); // e.g. a backup restored
    expect(ensureRulesOnce(h, () => undefined).status).not.toBe('failed');
    expect([ensureCalls(), rulesImportIssue()]).toEqual([2, null]);
  });

  it('a transient `retry` is not kept: calls within RETRY_BACKOFF_MS reuse it, the next one after tries again', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
      tmp.useAppDb();
      const h = getDbHandle();
      vi.mocked(ensureRulesSeeded).mockReturnValueOnce({ status: 'retry', block: rulesImportBlock('RULES_EMPTY', 'SQLITE_BUSY') });
      expect(ensureRulesOnce(h, () => undefined).status).toBe('retry');
      expect(rulesImportIssue()).toMatchObject({ code: 'RULES_EMPTY' });
      vi.setSystemTime(Date.now() + RETRY_BACKOFF_MS - 1);
      expect([ensureRulesOnce(h, () => undefined).status, ensureCalls()]).toEqual(['retry', 1]);
      vi.setSystemTime(Date.now() + 1);
      expect([ensureRulesOnce(h, () => undefined).status, ensureCalls()]).toEqual(['seeded', 2]);
      expect([ensureRulesOnce(h, () => undefined).status, ensureCalls()]).toEqual(['seeded', 2]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('logs an outcome only when it changed: one line for a retry that repeats, a new line for another block', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      tmp.useAppDb();
      const h = getDbHandle();
      const log: string[] = [];
      const busy = { status: 'retry', block: rulesImportBlock('RULES_EMPTY', 'SQLITE_BUSY') } as const;
      vi.mocked(ensureRulesSeeded).mockReturnValueOnce(busy).mockReturnValueOnce(busy).mockReturnValueOnce(blocked);
      for (let i = 0; i < 3; i++) {
        ensureRulesOnce(h, (l) => log.push(l));
        vi.setSystemTime(Date.now() + RETRY_BACKOFF_MS);
      }
      expect(ensureCalls()).toBe(3);
      expect(log).toEqual([
        expect.stringMatching(/^\[rules\] rules not brought up to date \(retry\): Rules seed failed: SQLITE_BUSY/),
        expect.stringMatching(/^\[rules\] rules not brought up to date \(failed\): Stored rules cannot be upgraded: UNIT_SCHEMA_INVALID/),
      ]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('the retired bubble-list variable', () => {
  it('is logged once while set (blank counts as unset)', () => {
    const log: string[] = [];
    vi.stubEnv(RETIRED_CHILDREN_ENV, '   ');
    expect(warnRetiredChildrenEnvOnce((l) => log.push(l))).toBe(false);
    vi.stubEnv(RETIRED_CHILDREN_ENV, 'tests/fixtures/no-collection-children.yaml');
    expect(warnRetiredChildrenEnvOnce((l) => log.push(l))).toBe(true);
    expect(warnRetiredChildrenEnvOnce((l) => log.push(l))).toBe(false);
    expect(log).toEqual([expect.stringMatching(/^\[rules\] PDP_COLLECTION_CHILDREN_FILE is set but no longer used/)]);
  });
});
