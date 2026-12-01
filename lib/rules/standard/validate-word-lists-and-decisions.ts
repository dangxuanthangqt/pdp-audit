// Two checks that walk a whole unit value, whatever its kind:
//   DUPLICATE_LIST_VALUE   a word list (strings, or `{value, decision}`) holding one word twice: Python accepts it, the
//                          history records the whole list when it has one (phase 03) → warning. `"a"` and
//                          `{value: "a"}` are the same word. `range` is a [start, end] pair, not a word list.
//   RULE_WITHOUT_DECISION  info: the unit, or an entry of one of its lists of objects, records no `decision`.
// Paths: keyedIssuePath on the unit value (a repeated word is named by index: its word is not unique).

import { textValue, type TextItem } from '../decision-schema';
import { keyedIssuePath } from '../history/keyed-issue-path';
import { DUPLICATE_LIST_VALUE, RULE_WITHOUT_DECISION, type RuleIssue } from '../rule-issue';
import { checkIssue } from './issue-severity';

type Obj = Readonly<Record<string, unknown>>;

/** Keys whose list of strings is not a word list. */
const NOT_WORD_LISTS: ReadonlySet<string> = new Set(['range']);

const isObject = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
/** `{value, decision}`: a word with a decision (it always has one). */
const isWordWithDecision = (v: unknown): v is TextItem =>
  isObject(v) && typeof v.value === 'string' && isObject(v.decision) && Object.keys(v).length === 2;
const isWordList = (list: readonly unknown[]): list is TextItem[] =>
  list.length > 0 && list.every((x) => typeof x === 'string' || isWordWithDecision(x));

interface Walk {
  readonly unit: string;
  /** The whole unit value: paths are built on it. */
  readonly root: Obj;
  readonly issues: RuleIssue[];
}

function repeatedWords(w: Walk, parts: readonly PropertyKey[], list: readonly TextItem[]): void {
  const seen = new Set<string>();
  list.forEach((item, i) => {
    const word = textValue(item);
    if (seen.has(word)) w.issues.push(checkIssue(DUPLICATE_LIST_VALUE, w.unit, keyedIssuePath(w.root, [...parts, i]), `${JSON.stringify(word)} is listed twice`));
    seen.add(word);
  });
}

function walk(w: Walk, value: unknown, parts: readonly PropertyKey[]): void {
  if (Array.isArray(value)) {
    if (isWordList(value)) {
      if (!NOT_WORD_LISTS.has(String(parts[parts.length - 1]))) repeatedWords(w, parts, value);
      return;
    }
    value.forEach((item, i) => {
      if (!isObject(item)) return;
      const at = [...parts, i];
      if (item.decision === undefined) w.issues.push(checkIssue(RULE_WITHOUT_DECISION, w.unit, keyedIssuePath(w.root, at), 'no decision recorded'));
      walk(w, item, at);
    });
    return;
  }
  if (!isObject(value)) return;
  for (const [k, v] of Object.entries(value)) if (k !== 'decision') walk(w, v, [...parts, k]);
}

/** Repeated words and missing decisions in one unit (`value` = the parsed product type or shared unit). */
export function validateWordListsAndDecisions(unit: string, value: Obj): RuleIssue[] {
  const w: Walk = { unit, root: value, issues: [] };
  if (value.decision === undefined) w.issues.push(checkIssue(RULE_WITHOUT_DECISION, unit, '', 'no decision recorded'));
  walk(w, value, []);
  return w.issues;
}
