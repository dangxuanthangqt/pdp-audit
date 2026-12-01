// The app's default rule source (phase 06): the process database, brought up to date with the Python copies of this
// build ONCE per process and database (ensureRulesCurrent) — again only after a transient `retry`, or after a block once
// the rules version moved. The retired PDP_COLLECTION_CHILDREN_FILE is logged once while it is still set.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDbHandle } from '@/lib/db/client';
import { appRuleSource, ensureRulesOnce, resetRulesImportState, RETRY_BACKOFF_MS, rulesImportIssue } from '@/lib/rules/app-rule-source';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { ensureRulesCurrent } from '@/lib/rules/import/ensure-rules-current';
import { rulesImportBlock } from '@/lib/rules/import/rules-import-status';
import { RETIRED_CHILDREN_ENV, warnRetiredChildrenEnvOnce } from '@/lib/rules/retired-children-env';
import { importedModel } from '../../fixtures/rules-standard/broken-unit';
import { scalar, tmpPathFixture } from '../../helpers/memory-db';

vi.mock('@/lib/rules/import/ensure-rules-current', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/rules/import/ensure-rules-current')>();
  return { ...real, ensureRulesCurrent: vi.fn(real.ensureRulesCurrent) };
});

const tmp = tmpPathFixture();
const ensureCalls = () => vi.mocked(ensureRulesCurrent).mock.calls.length;
beforeEach(() => {
  resetRulesImportState();
  vi.mocked(ensureRulesCurrent).mockClear();
});
afterEach(() => vi.unstubAllEnvs());

describe('appRuleSource', () => {
  it('imports the Python copies into the process database on first use, once (one python-sync change set)', () => {
    tmp.useAppDb();
    const log: string[] = [];
    const h = getDbHandle();
    expect(ensureRulesOnce(h, (l) => log.push(l))).toMatchObject({ status: 'imported', changes: 80 });
    const source = appRuleSource();
    expect([source.kind, source.signature(), source.load().issues.filter((i) => i.severity === 'error')]).toEqual(['database', '1', []]);
    expect([scalar(h, 'select count(*) from rule_product_types'), scalar(h, "select count(*) from rule_change_sets where source = 'python-sync'")]).toEqual([72, 1]);
    expect([ensureCalls(), log]).toEqual([1, [expect.stringMatching(/^\[rules\] rules imported from the Python copies: 80 change\(s\)/)]]);
    expect(rulesImportIssue()).toBeNull();
  });
});

describe('ensureRulesOnce', () => {
  const blocked = { status: 'failed', block: rulesImportBlock('RULES_STALE', 'SOURCE_COPY_INVALID config/seasons.yaml: bad'), importerRan: true } as const;

  it('a block is kept (and shown as a whole-rules issue) until the rules version moves; then it runs again', () => {
    tmp.useAppDb();
    const h = getDbHandle();
    vi.mocked(ensureRulesCurrent).mockReturnValueOnce(blocked);
    expect(ensureRulesOnce(h, () => undefined)).toBe(blocked);
    expect(rulesImportIssue()).toMatchObject({ code: 'RULES_STALE', unit: 'rules', severity: 'error' });
    expect(ensureRulesOnce(h, () => undefined)).toBe(blocked);
    expect(ensureCalls()).toBe(1);
    applyRuleChangeSet(h, importedModel(), { actor: 'developer', source: 'python-sync' }); // e.g. npm run rules:sync
    expect(ensureRulesOnce(h, () => undefined).status).not.toBe('failed');
    expect([ensureCalls(), rulesImportIssue()]).toEqual([2, null]);
  });

  it('a transient `retry` is not kept: calls within RETRY_BACKOFF_MS reuse it, the next one after tries again', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
      tmp.useAppDb();
      const h = getDbHandle();
      vi.mocked(ensureRulesCurrent).mockReturnValueOnce({ status: 'retry', block: rulesImportBlock('RULES_EMPTY', 'SQLITE_BUSY') });
      expect(ensureRulesOnce(h, () => undefined).status).toBe('retry');
      expect(rulesImportIssue()).toMatchObject({ code: 'RULES_EMPTY' });
      vi.setSystemTime(Date.now() + RETRY_BACKOFF_MS - 1);
      expect([ensureRulesOnce(h, () => undefined).status, ensureCalls()]).toEqual(['retry', 1]);
      vi.setSystemTime(Date.now() + 1);
      expect([ensureRulesOnce(h, () => undefined).status, ensureCalls()]).toEqual(['imported', 2]);
      expect([ensureRulesOnce(h, () => undefined).status, ensureCalls()]).toEqual(['imported', 2]);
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
      vi.mocked(ensureRulesCurrent).mockReturnValueOnce(busy).mockReturnValueOnce(busy).mockReturnValueOnce(blocked);
      for (let i = 0; i < 3; i++) {
        ensureRulesOnce(h, (l) => log.push(l));
        vi.setSystemTime(Date.now() + RETRY_BACKOFF_MS);
      }
      expect(ensureCalls()).toBe(3);
      expect(log).toEqual([
        expect.stringMatching(/^\[rules\] rules not brought up to date \(retry\): Rules import failed: SQLITE_BUSY/),
        expect.stringMatching(/^\[rules\] rules not brought up to date \(failed\): Rules import failed: SOURCE_COPY_INVALID/),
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
