// A rule issue as the Rules pages show it (plan 261201-1055 phase 07): the issue with the link to its unit, put next to
// the cell it is about (unit + path in the history's path grammar), grouped by code for the history page. Messages stay
// the English text of the check; the import block (RULES_STALE, …) keeps only its technical line here (the sentence for
// Vi is the UI's, chosen by code: rules-page-state.ts).

import { formatIssue, RULE_SCHEMA_TOO_NEW, RULES_EMPTY, RULES_STALE, type RuleIssue, type RuleIssueSeverity } from '@/lib/rules/rule-issue';
import { unitHref } from './rule-links';

export interface IssueView {
  severity: RuleIssueSeverity;
  code: string;
  unit: string;
  /** Field inside the unit ('' = the whole unit). */
  path: string;
  /** English. */
  message: string;
  related: readonly string[];
  /** The page and anchor of the unit; null for the rules as a whole, the catalog as a whole, a catalog file, compiled/*. */
  href: string | null;
}

/** Codes of the import block: their message is `<Vietnamese for Vi>\n<technical line>` (rules-import-status.ts). */
export const IMPORT_BLOCK_CODES: ReadonlySet<string> = new Set([RULES_STALE, RULES_EMPTY, RULE_SCHEMA_TOO_NEW]);

/** The English part of an issue's message: the technical line of an import block, else the message. */
export function technicalMessage(issue: Pick<RuleIssue, 'code' | 'message'>): string {
  const nl = issue.message.indexOf('\n');
  return IMPORT_BLOCK_CODES.has(issue.code) && nl >= 0 ? issue.message.slice(nl + 1) : issue.message;
}

/** One line to copy: `<unit> › <path>: <message>` (technical part only). */
export const technicalLine = (issue: RuleIssue): string => formatIssue({ ...issue, message: technicalMessage(issue) });

export const toIssueView = (i: RuleIssue): IssueView => ({
  severity: i.severity, code: i.code, unit: i.unit, path: i.path, message: technicalMessage(i), related: i.related ?? [], href: unitHref(i.unit),
});

/** Shown issues (blocking and warnings); `info` is only counted. */
export const isShownIssue = (i: Pick<RuleIssue, 'severity'>): boolean => i.severity !== 'info';

export interface IssueCounts {
  errors: number;
  warnings: number;
  infos: number;
}

export function countIssues(issues: readonly Pick<RuleIssue, 'severity'>[]): IssueCounts {
  const n = (s: RuleIssueSeverity) => issues.filter((i) => i.severity === s).length;
  return { errors: n('error'), warnings: n('warning'), infos: n('info') };
}

const isUnder = (path: string, parent: string): boolean =>
  parent === '' || path === parent || path.startsWith(`${parent}.`) || path.startsWith(`${parent}[`);

/**
 * Hands each shown issue of one unit to the first cell that takes it, so an issue appears exactly once: `take(path)`
 * gives the issues at `path` or under it not taken yet (`exact` only at it), `rest()` what no cell took.
 */
export interface IssuePlacer {
  take(path: string, mode?: 'under' | 'exact'): IssueView[];
  rest(): IssueView[];
}

export function issuePlacer(unitIssues: readonly RuleIssue[]): IssuePlacer {
  const open = unitIssues.filter(isShownIssue).map(toIssueView);
  const taken = new Set<IssueView>();
  const pick = (match: (i: IssueView) => boolean) => {
    const out = open.filter((i) => !taken.has(i) && match(i));
    out.forEach((i) => taken.add(i));
    return out;
  };
  return {
    take: (path, mode = 'under') => pick((i) => (mode === 'exact' ? i.path === path : isUnder(i.path, path))),
    rest: () => pick(() => true),
  };
}

export interface IssueGroupView {
  code: string;
  severity: RuleIssueSeverity;
  issues: IssueView[];
}

/** Shown issues grouped by code: blocking first, then by code; issues keep their order. */
export function groupIssuesByCode(issues: readonly RuleIssue[]): IssueGroupView[] {
  const groups = new Map<string, IssueGroupView>();
  for (const i of issues.filter(isShownIssue)) {
    const g = groups.get(i.code) ?? { code: i.code, severity: i.severity, issues: [] };
    if (i.severity === 'error') g.severity = 'error';
    g.issues.push(toIssueView(i));
    groups.set(i.code, g);
  }
  const rank = (g: IssueGroupView) => (g.severity === 'error' ? 0 : 1);
  return [...groups.values()].sort((a, b) => rank(a) - rank(b) || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
}
