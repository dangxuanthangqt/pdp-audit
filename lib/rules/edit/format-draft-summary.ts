// The text of `npm run rules:import` (the CLI of the developer): what a rules change would do, one line per unit, the
// blocking issues and the warnings as the technical lines to copy, and the exit code of a refusal. Pure.
//   exit 0  written / nothing to write / --dry-run   1  blocking issue, refused or declined   2  bad usage   3  the rules
//   changed since the file was read (RULES_VERSION_CONFLICT)

import { RuleChangeSetRefused } from '../history/apply-rule-change-set';
import { formatIssue, RULES_VERSION_CONFLICT } from '../rule-issue';
import type { DraftOutcome } from './create-rule-draft';

export const EXIT_OK = 0;
export const EXIT_REFUSED = 1;
export const EXIT_USAGE = 2;
export const EXIT_CONFLICT = 3;

const MAX_UNIT_LINES = 40;
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

export function summaryLines(out: DraftOutcome): string[] {
  const lines: string[] = [];
  if (out.file) lines.push(`File: ${out.file.fileName} (${out.file.scope ?? 'unknown scope'}, written at rules version ${out.file.rulesVersion ?? '?'}); the app has rules version ${out.rulesVersion}`);
  for (const issue of out.blocking) lines.push(`error: ${formatIssue(issue)}`);
  for (const issue of out.warnings) lines.push(`warning: ${formatIssue(issue)}`);
  const count = (change: string) => out.diff.filter((d) => d.change === change).length;
  const shown = out.diff.slice(0, MAX_UNIT_LINES);
  lines.push(`${plural(out.diff.length, 'unit')} would change: ${count('added')} added, ${count('changed')} changed, ${count('removed')} removed`);
  for (const d of shown) lines.push(`  ${d.change.padEnd(7)} ${d.unit} (${plural(d.leaves.length, 'change')})`);
  if (out.diff.length > shown.length) lines.push(`  ... and ${out.diff.length - shown.length} more`);
  return lines;
}

/** The exit code of an error raised while applying. */
export const refusalExitCode = (err: unknown): number => (err instanceof RuleChangeSetRefused && err.code === RULES_VERSION_CONFLICT ? EXIT_CONFLICT : EXIT_REFUSED);
