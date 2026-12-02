// Checks inside the shared units that feed data loading rather than the checks, against the code that reads them:
//   odoo-columns         Python reads record_id and the 2 bundle component columns with `ix[...]` (audit/fetch/odoo.py
//                        lines 90, 102, 104): without them the load stops (KeyError) → blocking. Any other record field
//                        without a column is only always empty (no sku: every row skipped) → warning. Two fields on
//                        one header: Python runs → warning until the cutover.
//   seasons              the first present of `fixed`, `range`, `rule` (the one holiday-providers.ts:66-77 reads), read
//                        with the calendar's own date reader (lib/season/date-rules.ts); today a bad one only leaves
//                        that occasion without a date → warning.
//   collection-children  one bubble twice under a parent: the stored key is (parent, lower-case handle) → blocking.
// Repeated occasions, parents and fields are the compiler's (validate-standard-rules.ts). Paths: keyedIssuePath.

import { textValue } from '../decision-schema';
import { keyedIssuePath } from '../history/keyed-issue-path';
import {
  CHILDREN_DUPLICATE_HANDLE,
  ODOO_COLUMN_DUPLICATE_HEADER,
  ODOO_COLUMN_FIELD_MISSING,
  ODOO_COLUMN_REQUIRED_MISSING,
  SEASON_DATE_RULE_INVALID,
  SEASON_OCCASION_ALSO_EXCLUDED,
  sharedUnitKey,
  type RuleIssue,
} from '../rule-issue';
import { ODOO_COMPONENT_FIELDS, ODOO_RECORD_FIELDS } from '@/lib/domain/odoo-product';
import { applyRule, DateRuleError, monthDay } from '@/lib/season/date-rules';
import { checkIssue } from './issue-severity';
import type { SharedParams } from './schemas-shared';

/** The fields the Odoo load cannot run without (the columns form marks exactly these as required). */
export const REQUIRED_ODOO_FIELDS: readonly string[] = ['record_id', ...ODOO_COMPONENT_FIELDS];
/** Any year: the date reader clamps a day to its month, so only the text decides whether it reads. */
const SAMPLE_YEAR = 2024;

export function validateOdooColumns(c: SharedParams['odoo-columns']): RuleIssue[] {
  const unit = sharedUnitKey('odoo-columns');
  const issues: RuleIssue[] = [];
  const fields = new Set(c.columns.map((col) => col.field));
  for (const f of REQUIRED_ODOO_FIELDS.filter((x) => !fields.has(x))) {
    issues.push(checkIssue(ODOO_COLUMN_REQUIRED_MISSING, unit, 'columns', `no column for ${f}: the Odoo load cannot read the export`));
  }
  for (const f of ODOO_RECORD_FIELDS.filter((x) => !REQUIRED_ODOO_FIELDS.includes(x) && !fields.has(x))) {
    const effect = f === 'sku' ? 'every Odoo row is skipped ("Product without SKU skipped")' : `${f} is always empty`;
    issues.push(checkIssue(ODOO_COLUMN_FIELD_MISSING, unit, 'columns', `no column for ${f}: ${effect}`));
  }
  const byHeader = new Map<string, number>();
  c.columns.forEach((col, j) => {
    const i = byHeader.get(col.header);
    if (i === undefined) return void byHeader.set(col.header, j);
    const earlier = c.columns[i]!;
    if (earlier.field === col.field) return; // the same column twice: ODOO_COLUMN_DUPLICATE_FIELD
    const message = `header ${JSON.stringify(col.header)} is also read by ${earlier.field} (${keyedIssuePath(c, ['columns', i])})`;
    issues.push(checkIssue(ODOO_COLUMN_DUPLICATE_HEADER, unit, keyedIssuePath(c, ['columns', j, 'header']), message));
  });
  return issues;
}

export function validateSeasons(s: SharedParams['seasons']): RuleIssue[] {
  const unit = sharedUnitKey('seasons');
  const issues: RuleIssue[] = [];
  const read = (i: number, field: string, shown: unknown, reader: () => unknown) => {
    try {
      reader();
    } catch (err) {
      if (!(err instanceof DateRuleError)) throw err;
      const message = `${JSON.stringify(shown)} is not a date the calendar reads (${err.message}): the occasion gets no date from it`;
      issues.push(checkIssue(SEASON_DATE_RULE_INVALID, unit, keyedIssuePath(s, ['occasions', i, field]), message));
    }
  };
  const firstIndex = new Map<string, number>();
  s.occasions.forEach((o, i) => {
    if (!firstIndex.has(o.occasion)) firstIndex.set(o.occasion, i);
    const { fixed, range, rule } = o;
    if (fixed) read(i, 'fixed', fixed, () => monthDay(SAMPLE_YEAR, fixed));
    else if (range) read(i, 'range', range, () => range.map((d) => monthDay(SAMPLE_YEAR, d)));
    else if (rule) read(i, 'rule', rule, () => applyRule(SAMPLE_YEAR, rule));
  });
  (s.excluded ?? []).forEach((item, j) => {
    const i = firstIndex.get(textValue(item));
    if (i === undefined) return;
    const message = `${JSON.stringify(textValue(item))} is also an occasion (${keyedIssuePath(s, ['occasions', i])})`;
    issues.push(checkIssue(SEASON_OCCASION_ALSO_EXCLUDED, unit, keyedIssuePath(s, ['excluded', j]), message));
  });
  return issues;
}

export function validateCollectionChildren(c: SharedParams['collection-children']): RuleIssue[] {
  const unit = sharedUnitKey('collection-children');
  const issues: RuleIssue[] = [];
  c.parents.forEach((p, i) => {
    const seen = new Set<string>();
    (p.children ?? []).forEach((b, j) => {
      const handle = b.handle.toLowerCase();
      if (seen.has(handle)) {
        const message = `bubble ${JSON.stringify(handle)} is listed twice under ${JSON.stringify(p.parent)} (handles are compared in lower case)`;
        issues.push(checkIssue(CHILDREN_DUPLICATE_HANDLE, unit, keyedIssuePath(c, ['parents', i, 'children', j, 'handle']), message));
      }
      seen.add(handle);
    });
  });
  return issues;
}

export const validateSharedUnits = (shared: SharedParams): RuleIssue[] => [
  ...validateOdooColumns(shared['odoo-columns']),
  ...validateSeasons(shared.seasons),
  ...validateCollectionChildren(shared['collection-children']),
];
