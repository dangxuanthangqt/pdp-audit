// On the add page the form starts empty, so the server's "missing" for everything not typed yet would be a wall of red on a
// page nobody has touched. Until the first press of Review the changes those are left out (a field with a wrong value still
// shows its error at once); the edit page shows everything from the start. Pure; the status line counts what is shown.

import type { IssueView } from '../review/draft-api-types';
import type { SplitIssues } from './issue-field-map';
import type { ProfileForm } from './profile-form-model';

/** The server says a value is missing (or empty, or the group not chosen) and the person has not typed it. */
function isNotTypedYet(issue: IssueView, form: ProfileForm): boolean {
  if (issue.severity !== 'error') return false;
  const { key, params } = issue.sentence;
  return key === 'ruleIssues.zod.required' || (key === 'ruleIssues.zod.too_small' && params.bound === 'notEmpty') || (issue.path === 'group' && form.group === '');
}

export function visibleSplit(split: SplitIssues, form: ProfileForm): SplitIssues {
  const keep = (issue: IssueView) => !isNotTypedYet(issue, form);
  const byAddress = new Map<string, IssueView[]>();
  for (const [address, issues] of split.byAddress) {
    const kept = issues.filter(keep);
    if (kept.length) byAddress.set(address, kept);
  }
  const shown = [...byAddress.values(), split.orphan.filter(keep), split.other.filter(keep)].flat();
  return {
    byAddress,
    orphan: split.orphan.filter(keep),
    other: split.other.filter(keep),
    errors: shown.filter((i) => i.severity === 'error').length,
    warnings: shown.filter((i) => i.severity === 'warning').length,
  };
}
