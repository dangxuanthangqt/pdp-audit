// Product types + shared/naming + shared/spelling → old naming_rules.yaml. A `pattern_set` is resolved to its patterns
// (as the YAML alias did); not audited → `rule: skip`; trademarks become the old ordered map again.

import { DUPLICATE_LIST_KEY, sharedUnitKey, UNKNOWN_PATTERN_SET, type RuleIssue } from '../rule-issue';
import { compileIssue, optionalKey, uniqueKeyed, wordList } from './compile-keyed-entries';
import type { CompileProductType } from './compile-price-rules';
import type { NamingShared, SpellingShared } from './schemas-shared';

type Obj = Record<string, unknown>;

function namingRule({ product: p, unit }: CompileProductType, naming: NamingShared, issues: RuleIssue[]): Obj | undefined {
  if (!p.audited) return { rule: 'skip' };
  const n = p.name;
  if (!n) return undefined;
  const note = optionalKey('note', n.note);
  if (n.rule) return { rule: n.rule, ...note };
  if (n.patterns) return { patterns: [...n.patterns], ...note };
  const sets = naming.pattern_sets ?? {};
  const name = n.pattern_set ?? '';
  if (!Object.hasOwn(sets, name)) {
    issues.push(compileIssue(unit, 'name.pattern_set', `no pattern set "${name}" in shared/naming`, UNKNOWN_PATTERN_SET));
    return undefined;
  }
  return { patterns: [...sets[name]!.patterns], ...note };
}

/** Old naming_rules.yaml: configurations in product type order, then trademarks and the two word lists. */
export function compileNamingRules(
  profiles: readonly CompileProductType[],
  naming: NamingShared,
  spelling: SpellingShared,
  issues: RuleIssue[],
): Obj {
  const configurations = Object.fromEntries(
    profiles.flatMap((pt) => {
      const rule = namingRule(pt, naming, issues);
      return rule ? [[pt.product.configuration, rule]] : [];
    }),
  );
  const at = { unit: sharedUnitKey('naming'), listPath: 'trademarks', keyField: 'word', code: DUPLICATE_LIST_KEY };
  const trademarks = naming.trademarks && Object.fromEntries(uniqueKeyed(naming.trademarks, (t) => t.word, at, issues).map(([word, t]) => [word, t.form]));
  return {
    configurations,
    ...optionalKey('trademarks', trademarks),
    ...optionalKey('spellcheck_whitelist', wordList(spelling.brand_words)),
    ...optionalKey('capitalization_whitelist', wordList(naming.capitalization_whitelist)),
  };
}
