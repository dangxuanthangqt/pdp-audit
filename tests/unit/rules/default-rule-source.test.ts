// The default rule source under the tests (Vitest setup file tests/helpers/use-imported-rule-source.ts): the importer's
// model of the Python copies, in memory, built once per test file, with no manual bubble list (like the Python
// conftest). Without a registered source a test gets a clear error, never the real ./data database, even from a module
// re-imported after vi.resetModules() (VITEST is set in the workers).
import { describe, expect, it, vi } from 'vitest';
import { getDefaultRuleSource, setDefaultRuleSourceForTests } from '@/lib/rules/sources/default-rule-source';
import type { RuleSource } from '@/lib/rules/sources/rule-source';
import { realModel } from './rule-tables-test-db';

/** What the app passes (its database source): must never be called under the tests. */
const appSource = (): RuleSource => {
  throw new Error('the app database source was used in a test');
};

describe('default rule source in tests', () => {
  it('is the imported model of the Python copies, built once, with an empty collection-children unit', () => {
    const source = getDefaultRuleSource(appSource);
    expect([source.kind, source.id]).toEqual(['model', 'model:imported-python-copies']);
    expect(getDefaultRuleSource(appSource)).toBe(source);
    const { data, issues } = source.load();
    expect(issues).toEqual([]);
    const model = realModel();
    expect(data).toStrictEqual({ ...model, shared: { ...model.shared, 'collection-children': { parents: [] } } });
  });

  it('a module re-imported after vi.resetModules() (no factory registered in it): still the clear error, never the app source', async () => {
    vi.resetModules();
    const fresh = await import('@/lib/rules/sources/default-rule-source');
    expect(() => fresh.getDefaultRuleSource(appSource)).toThrow(/No default rule source in this test/);
  });

  it('none registered: a clear error instead of falling back to ./data/pdp-audit.db', () => {
    setDefaultRuleSourceForTests(null);
    expect(() => getDefaultRuleSource(appSource)).toThrow(/No default rule source in this test.*never read \.\/data\/pdp-audit\.db/);
  });
});
