// A title pattern the checker cannot build blocks every scan: NameChecker compiles the patterns of every
// configuration in its constructor (lib/checks/naming/index.ts), so one pattern with a `[` without its `]` (or the
// other way round) makes the checker throw for all products. Each pattern is compiled here with the same function
// (`compilePattern`); the ones it refuses are NAME_PATTERN_INVALID (blocking). Only brackets can fail: the literal text
// of a pattern is escaped. A pattern of a pattern set is reported once, at shared/naming, not at each product type
// that uses the set.
// A pattern that compiles can still be too slow: `{name}` and `{recipient}` become lazy "anything" parts, and matching a
// title that does not fit costs about 20 times more with each one (measured: 4 parts 50 ms, 5 parts 1.2 s, 6 parts 20 s per
// title), which would stall every scan. More than MAX_FREE_PARTS of them (counting those inside optional `[ … ]` parts) is
// NAME_PATTERN_TOO_COMPLEX (blocking). The real rules have at most 2.
// Paths: keyedIssuePath on the unit value (history grammar: a word of a word list is `[=word]`, `]` escaped).

import { compilePattern } from '@/lib/checks/naming/pattern';
import { keyedIssuePath } from '../history/keyed-issue-path';
import { NAME_PATTERN_INVALID, NAME_PATTERN_TOO_COMPLEX, sharedUnitKey, type RuleIssue } from '../rule-issue';
import type { CompileProductType } from './compile-price-rules';
import { checkIssue } from './issue-severity';
import type { NamingShared } from './schemas-shared';

const refused = (pattern: string): boolean => {
  try {
    compilePattern(pattern);
    return false;
  } catch {
    return true;
  }
};

/** The most free parts (`{name}`, `{recipient}`) one pattern may have. */
export const MAX_FREE_PARTS = 3;
const freeParts = (pattern: string): number => (pattern.match(/\{name\}|\{recipient\}/g) ?? []).length;

function invalidPatterns(unit: string, root: object, parts: readonly PropertyKey[], patterns: readonly string[]): RuleIssue[] {
  return patterns.flatMap((pattern, i) => {
    const path = keyedIssuePath(root, [...parts, i]);
    const quoted = JSON.stringify(pattern);
    const free = freeParts(pattern);
    return [
      ...(refused(pattern) ? [checkIssue(NAME_PATTERN_INVALID, unit, path, `the title pattern ${quoted} cannot be compiled: "[" and "]" must come in pairs`)] : []),
      ...(free > MAX_FREE_PARTS
        ? [checkIssue(NAME_PATTERN_TOO_COMPLEX, unit, path, `the title pattern ${quoted} has ${free} free parts ({name} or {recipient}); at most ${MAX_FREE_PARTS} are allowed`)]
        : []),
    ];
  });
}

/** The own `name.patterns` of each audited product type and the patterns of every pattern set of shared/naming. */
export function validateNamePatterns(profiles: readonly CompileProductType[], naming: NamingShared): RuleIssue[] {
  const own = profiles.flatMap(({ product, unit }) => (product.audited && product.name?.patterns ? invalidPatterns(unit, product, ['name', 'patterns'], product.name.patterns) : []));
  const sets = Object.entries(naming.pattern_sets ?? {}).flatMap(([name, set]) => invalidPatterns(sharedUnitKey('naming'), naming, ['pattern_sets', name, 'patterns'], set.patterns));
  return [...own, ...sets];
}
