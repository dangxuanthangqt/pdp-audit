// Shared by the rule-table tests (phase 03): a migrated in-memory database closed after each test, today's real rules
// as a standard model (the importer on the Python copies, phase 04), and small readers of the rule and history tables.

import { afterEach } from 'vitest';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';
import { importRulesFromPythonCopies } from '@/lib/rules/import/import-rules-from-python-copies';
import { formatIssue } from '@/lib/rules/rule-issue';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';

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

let real: StandardRuleData | undefined;
/** Today's real rules (the importer on the Python copies of this checkout), a fresh copy per call. */
export function realModel(): StandardRuleData {
  if (!real) {
    const res = importRulesFromPythonCopies(process.cwd());
    if (!res.data) throw new Error(res.issues.map(formatIssue).join('\n'));
    real = res.data;
  }
  return structuredClone(real);
}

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
