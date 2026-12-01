// `npm run rules:check` (CI, and npm test through rules-import-annotations.test.ts): the importer runs clean on the
// Python copies of this checkout, every annotation lands, and the model passes the pre-write check. Reads only.
//   exit 0  clean (warnings are printed)   exit 1  at least one error

import { importRulesFromPythonCopies } from '@/lib/rules/import/import-rules-from-python-copies';
import { blockingIssuesBeforeWrite } from '@/lib/rules/import/validate-before-write';
import { formatIssue, type RuleIssue } from '@/lib/rules/rule-issue';

/** One line per issue, as both rules CLIs print them. */
export const issueLines = (issues: readonly RuleIssue[]): string[] =>
  issues.map((i) => `${i.severity === 'error' ? 'ERROR' : 'warning'} ${i.code} ${formatIssue(i)}`);

export function checkRulesImport(projectRoot: string): { code: 0 | 1; lines: string[] } {
  const res = importRulesFromPythonCopies(projectRoot);
  const issues = res.data ? [...res.issues, ...blockingIssuesBeforeWrite(res.data)] : res.issues;
  const lines = issueLines(issues);
  const errors = issues.filter((i) => i.severity === 'error').length;
  if (errors || !res.data) return { code: 1, lines: [...lines, `rules:check: ${errors} error(s); fix the Python copies or rules-sync/annotations.yaml`] };
  return { code: 0, lines: [...lines, `rules:check: OK (${res.data.productTypes.length} product types, 8 shared units)`] };
}
