// What a rule problem looks like where a person reads it: one `<unit> › <path>: <message>` line per problem (formatIssue),
// e.g. `product-types/lovepop-card › price.prices.non_license: Invalid input: expected number`; a message on several
// lines (the import block: Vietnamese for Vi, then the developer's line) gives several lines. RuleUnitError is what an
// accessor (rule-sets.ts) throws when the unit it needs is missing or blocked: the job or page then shows these lines.

import { formatIssue, type RuleIssue } from './rule-issue';

/** The display lines of the given issues (pages, DataStatus.rules[].error, job refusals). */
export const ruleErrorLines = (issues: readonly RuleIssue[]): string[] => issues.flatMap((i) => formatIssue(i).split('\n'));

export class RuleUnitError extends Error {
  constructor(readonly issues: readonly RuleIssue[]) {
    super(ruleErrorLines(issues).join('\n'));
    this.name = 'RuleUnitError';
  }

  get lines(): string[] {
    return ruleErrorLines(this.issues);
  }
}
