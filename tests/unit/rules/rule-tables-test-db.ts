// Shared by the rule-table tests (phase 03): a migrated in-memory database closed after each test, today's real rules
// as a standard model (the seed, rules/rules-seed.json), and small readers of the rule and history tables.

import { afterEach } from 'vitest';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';
import { seedRuleModel } from '../../helpers/seed-rule-model';

/** Fresh migrated `:memory:` databases, closed after each test. */
export function useRulesDb(): () => DbHandle {
  const open: DbHandle[] = [];
  afterEach(() => open.splice(0).forEach(closeHandle));
  return () => {
    const h = openDatabase(':memory:');
    open.push(h);
    return h;
  };
}

/** Today's real rules (the seed), a fresh copy per call. */
export const realModel = (): StandardRuleData => seedRuleModel();

export const count = (h: DbHandle, table: string): number =>
  (h.sqlite.prepare(`select count(*) as n from "${table}"`).get() as { n: number }).n;

export const rulesVersion = (h: DbHandle): string | undefined =>
  (h.sqlite.prepare("select value from meta where key = 'rules_version'").get() as { value: string } | undefined)?.value;

export interface ChangeRow {
  change_set_id: number;
  unit: string;
  path: string;
  old_json: string | null;
  new_json: string | null;
  old_schema_version: number | null;
  new_schema_version: number | null;
  old_position: number | null;
  new_position: number | null;
}

export const changeRows = (h: DbHandle, changeSetId?: number): ChangeRow[] =>
  h.sqlite
    .prepare(
      'select change_set_id, unit, path, old_json, new_json, old_schema_version, new_schema_version, old_position, new_position from rule_changes ' +
        (changeSetId === undefined ? 'order by id' : 'where change_set_id = ? order by id'),
    )
    .all(...(changeSetId === undefined ? [] : [changeSetId])) as ChangeRow[];

/** Everything a rules write may touch, to prove that a refused or failed write changed nothing. */
export const ruleTablesDump = (h: DbHandle): unknown[] =>
  ['rule_product_types', 'rule_shared', 'rule_change_sets', 'rule_changes'].map((t) => h.sqlite.prepare(`select * from "${t}" order by rowid`).all()).concat([rulesVersion(h)]);
