// `npm run rules:check` (CI, and npm test through rules-import-annotations.test.ts): the importer runs clean on the
// Python copies of this checkout, every annotation lands, and the model passes the pre-write check. Reads only.
// `--warnings` also prints the warnings of the rules check (validateRuleSet with the repo catalog), grouped by code;
// they never change the exit code.
//   exit 0  clean (warnings are printed)   exit 1  at least one error

import { importRulesFromPythonCopies } from '@/lib/rules/import/import-rules-from-python-copies';
import { blockingIssuesBeforeWrite } from '@/lib/rules/import/validate-before-write';
import { formatIssue, type RuleIssue } from '@/lib/rules/rule-issue';
import { readCatalogYaml } from '@/lib/rules/sources/yaml/read-catalog-yaml';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';
import { validateRuleSet } from '@/lib/rules/standard/validate-standard-rules';

/** One line per issue, as both rules CLIs print them. */
export const issueLines = (issues: readonly RuleIssue[]): string[] =>
  issues.map((i) => `${i.severity === 'error' ? 'ERROR' : 'warning'} ${i.code} ${formatIssue(i)}`);

/** The warnings of the rules check, grouped by code (codes in alphabetical order, issues in check order). */
export function validationWarningLines(data: StandardRuleData): string[] {
  const warnings = validateRuleSet({ catalog: readCatalogYaml().rules, data }).filter((i) => i.severity === 'warning');
  const byCode = new Map<string, RuleIssue[]>();
  for (const w of warnings) byCode.set(w.code, [...(byCode.get(w.code) ?? []), w]);
  const groups = [...byCode].sort(([a], [b]) => (a < b ? -1 : 1));
  return [
    `rules:check warnings (${warnings.length}), by code:`,
    ...groups.flatMap(([code, list]) => [`  ${code} (${list.length})`, ...list.map((i) => `    ${formatIssue(i)}`)]),
  ];
}

export function checkRulesImport(projectRoot: string, opts: { warnings?: boolean } = {}): { code: 0 | 1; lines: string[] } {
  const res = importRulesFromPythonCopies(projectRoot);
  const issues = res.data ? [...res.issues, ...blockingIssuesBeforeWrite(res.data)] : res.issues;
  const lines = [...issueLines(issues), ...(opts.warnings && res.data ? validationWarningLines(res.data) : [])];
  const errors = issues.filter((i) => i.severity === 'error').length;
  if (errors || !res.data) return { code: 1, lines: [...lines, `rules:check: ${errors} error(s); fix the Python copies or rules-sync/annotations.yaml`] };
  return { code: 0, lines: [...lines, `rules:check: OK (${res.data.productTypes.length} product types, 8 shared units)`] };
}
