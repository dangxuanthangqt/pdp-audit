// RULE_WITHOUT_DECISION is only counted (info), except for what was changed in the app on or after the cutover date
// (2026-12-02): such an entry without a decision is a warning. Read from the history: a change set of a source the seed
// cannot rebuild (not seed, python-sync or upgrade) at or after the cutover, touching the entry itself, one of its own
// fields, or the whole list/unit above it. A field inside a nested list entry is that entry's business, not its parent's.
import { describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { createDatabaseRuleSource } from '@/lib/rules/sources/database-rule-source';
import { RULES_CUTOVER_DATE } from '@/lib/rules/standard/issue-severity';
import { realModel, useRulesDb } from './rule-tables-test-db';

const CARD = 'product-types/lovepop-card';

function seeded(h: DbHandle): void {
  applyRuleChangeSet(h, realModel(), { actor: 'app-startup', source: 'seed', reason: 'seed', at: '2026-12-02T08:00:00' });
  h.sqlite.prepare("update rule_product_types set decision_json = null where configuration = 'Lovepop Card'").run();
}

function changed(h: DbHandle, at: string, source: string, unit: string, path: string): void {
  const id = h.sqlite.prepare('insert into rule_change_sets(at, actor, source) values (?, ?, ?)').run(at, 'Vi', source).lastInsertRowid;
  h.sqlite.prepare("insert into rule_changes(change_set_id, unit, path, old_json, new_json) values (?, ?, ?, '1', '2')").run(id, unit, path);
  h.sqlite.prepare("update meta set value = cast(value as integer) + 1 where key = 'rules_version'").run();
}

const severityOf = (h: DbHandle, unit: string, path = '') =>
  loadAllRules({ source: createDatabaseRuleSource(h) }).issues.filter((i) => i.code === 'RULE_WITHOUT_DECISION' && i.unit === unit && i.path === path).map((i) => i.severity);

describe('RULE_WITHOUT_DECISION after the cutover', () => {
  const open = useRulesDb();

  it('the cutover date is 2026-12-02', () => expect(RULES_CUTOVER_DATE).toBe('2026-12-02'));

  it('seeded only (even on the cutover day): info', () => {
    const h = open();
    seeded(h);
    expect(severityOf(h, CARD)).toEqual(['info']);
  });

  it('a field of the unit changed in the app on the cutover day: warning; other units stay info', () => {
    const h = open();
    seeded(h);
    changed(h, '2026-12-02T09:00:00', 'ui', CARD, 'price.prices.non_license');
    expect(severityOf(h, CARD)).toEqual(['warning']);
    const others = loadAllRules({ source: createDatabaseRuleSource(h) }).issues.filter((i) => i.code === 'RULE_WITHOUT_DECISION' && i.unit !== CARD);
    expect(others.length).toBeGreaterThan(0);
    expect(new Set(others.map((i) => i.severity))).toEqual(new Set(['info']));
  });

  it('the whole unit replaced in the app: warning', () => {
    const h = open();
    seeded(h);
    changed(h, '2026-12-03T09:00:00', 'ui', CARD, '');
    expect(severityOf(h, CARD)).toEqual(['warning']);
  });

  it('before the cutover date, or by a source the seed rebuilds (seed, python-sync, upgrade): info', () => {
    const h = open();
    seeded(h);
    changed(h, '2026-12-01T23:59:59', 'ui', CARD, 'price.prices.non_license');
    changed(h, '2026-12-05T09:00:00', 'upgrade', CARD, '');
    changed(h, '2026-12-05T09:00:00', 'python-sync', CARD, '');
    expect(severityOf(h, CARD)).toEqual(['info']);
  });

  it('a change inside a nested list entry is the entry\'s business: the unit stays info', () => {
    const h = open();
    seeded(h);
    changed(h, '2026-12-02T09:00:00', 'ui', CARD, 'price.packs[size=3].non_license');
    expect(severityOf(h, CARD)).toEqual(['info']);
  });
});
