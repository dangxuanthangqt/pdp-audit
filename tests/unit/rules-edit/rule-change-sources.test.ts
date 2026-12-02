// The change sources of the rule editing plan: `import`, `ui` and `undo` are written by a person in the app, so none is
// rebuildable (each needs `expectedVersion`), the history treats them as changes made in the app, and every source has
// a label in both languages.
import { describe, expect, it } from 'vitest';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { isRebuildableRuleSource, REBUILDABLE_RULE_SOURCES, RULE_CHANGE_SOURCES } from '@/lib/rules/history/write-rule-change-set';
import enRules from '@/messages/en/rules.json';
import viRules from '@/messages/vi/rules.json';
import { realModel, useRulesDb } from '../rules/rule-tables-test-db';

describe('rule change sources', () => {
  const open = useRulesDb();

  it('import, ui and undo are sources; only python-sync, seed and upgrade are rebuildable', () => {
    expect(RULE_CHANGE_SOURCES).toEqual(['python-sync', 'seed', 'upgrade', 'import', 'ui', 'undo']);
    expect(REBUILDABLE_RULE_SOURCES).toEqual(['python-sync', 'seed', 'upgrade']);
    for (const s of ['import', 'ui', 'undo']) expect(isRebuildableRuleSource(s), s).toBe(false);
  });

  it.each(['import', 'ui', 'undo'] as const)('%s writes only with expectedVersion, and records the source, person, reason and reference', (source) => {
    const h = open();
    applyRuleChangeSet(h, realModel(), { actor: 'app', source: 'seed' });
    const next = realModel();
    next.shared.thresholds.old_sku_max = 4001;
    expect(() => applyRuleChangeSet(h, next, { actor: 'Vi', source })).toThrow(/expectedVersion is required/);
    const done = applyRuleChangeSet(h, next, { actor: 'Vi', source, reason: 'why', sourceRef: 'ref-1', expectedVersion: 1 });
    expect(done.rulesVersion).toBe(2);
    expect(h.sqlite.prepare('select actor, source, reason, source_ref from rule_change_sets where id = ?').get(done.changeSetId)).toEqual({
      actor: 'Vi', source, reason: 'why', source_ref: 'ref-1',
    });
  });

  it('every source has a label in Vietnamese and in English', () => {
    for (const labels of [viRules.labels.changeSource, enRules.labels.changeSource] as Record<string, string>[]) {
      for (const s of RULE_CHANGE_SOURCES) expect(labels[s], s).toEqual(expect.any(String));
    }
  });
});
