// Warnings by meaning (plan 261202-2229 phase 11): a value the schema allows but that is probably a slip. A person who does
// not know the file format most often types a valid but silly value (a zero too many or too few), and the structure checks
// cannot see it. Three of them, each on what the change TOUCHED only (read from the difference, so rules nobody changed say
// nothing, and importing a file as it is adds nothing):
//   SEMANTIC_PRICE_JUMP      a price that moved by more than half of its old value, or is 0
//   SEMANTIC_THRESHOLD_JUMP  a number of shared/thresholds that moved by more than half
//   SEMANTIC_KEYWORD_SHORT   a keyword just added with 3 characters or fewer
// They are warnings: shown in the review next to the other warnings, never blocking (apply reads `canApply`). Pure: a
// function of the difference. The limits are in semantic-thresholds.ts.
//
// The difference lists a changed scalar as one leaf, a word of a word list as `keywords[=word]`, and a keyed element whose
// key was edited as one element removed and one added (rule-value-diff.ts), so each branch reads those shapes.

import { textValue, type TextItem } from '../../decision-schema';
import { checkIssue } from '../../standard/issue-severity';
import { SEMANTIC_KEYWORD_SHORT, SEMANTIC_PRICE_JUMP, SEMANTIC_THRESHOLD_JUMP, type RuleIssue } from '../../rule-issue';
import type { UnitDiff, UnitDiffLeaf } from '../rule-change-diff';
import { JUMP_RATIO, SHORT_KEYWORD_MAX_LENGTH, THRESHOLD_FIELDS } from './semantic-thresholds';

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isOldNew = (v: unknown): v is { old: number; new: number } => isObject(v) && isNumber(v.old) && isNumber(v.new);

// ---- prices -----------------------------------------------------------------------------------------------------------

/** The numbers of a price value: a number is one, an `{ old, new }` pair is two, anything else (`unknown`, `not-sold`, absent) none. */
const partsOf = (v: unknown): number[] => (isNumber(v) ? [v] : isOldNew(v) ? [v.old, v.new] : []);

/**
 * The (before, after) numbers to compare for a changed price leaf. Same shape: part by part. A number turned into a pair (or the
 * other way): every part against every part. No numbers before (`unknown`, `not-sold`, absent): only the new numbers, to be
 * judged for 0.
 */
function amountPairs(was: unknown, now: unknown): [before: number | undefined, after: number][] {
  const [before, after] = [partsOf(was), partsOf(now)];
  if (before.length === 0) return after.map((n) => [undefined, n]);
  if (before.length === after.length) return after.map((n, i) => [before[i], n]);
  return after.flatMap((n) => before.map((b): [number, number] => [b, n]));
}

/** More than `JUMP_RATIO` of the old value, in either direction; a price of 0 always counts when `zeroCounts`. */
const jumped = (before: number | undefined, after: number, zeroCounts: boolean): boolean =>
  (zeroCounts && after === 0) || (before !== undefined && before > 0 && Math.abs(after - before) / before > JUMP_RATIO);

/** A price amount of a product type: `price.prices.license`, `price.packs[size=3].non_license`, the `.new` of an old / new pair. */
const PRICE_AMOUNT = /^price\..*\.(?:non_license|license|old|new)$/;
/** A whole element added to a price list (`price.packs[size=6]`, `price.title_variants[keyword=Disney]`), or the whole `price`. */
const PRICE_ELEMENT = /^price(?:\..*\])?$/;
/** The fields of an added price element that hold amounts (a title variant keeps them in `prices`). */
const AMOUNT_FIELDS = ['non_license', 'license', 'prices'] as const;

function amountsIn(v: unknown, depth = 0): number[] {
  if (isNumber(v) || isOldNew(v)) return partsOf(v);
  if (!isObject(v) || depth > 2) return [];
  return AMOUNT_FIELDS.flatMap((field) => amountsIn(v[field], depth + 1));
}

function priceJump(unit: string, leaf: UnitDiffLeaf): RuleIssue[] {
  if (!unit.startsWith('product-types/')) return [];
  const pairs = PRICE_AMOUNT.test(leaf.path)
    ? amountPairs(leaf.old, leaf.new)
    : PRICE_ELEMENT.test(leaf.path) && isObject(leaf.new)
      ? amountsIn(leaf.new).map((n): [undefined, number] => [undefined, n]) // a new element has no old price: only 0 is suspect
      : [];
  const hit = pairs.find(([before, after]) => jumped(before, after, true));
  if (!hit) return [];
  const from = hit[0] === undefined ? 'no price' : String(hit[0]);
  return [checkIssue(SEMANTIC_PRICE_JUMP, unit, leaf.path, `price changed from ${from} to ${hit[1]} (more than half, or zero)`)];
}

// ---- thresholds -------------------------------------------------------------------------------------------------------

function thresholdJump(unit: string, leaf: UnitDiffLeaf): RuleIssue[] {
  if (unit !== 'shared/thresholds' || !THRESHOLD_FIELDS.includes(leaf.path) || !isNumber(leaf.old) || !isNumber(leaf.new)) return [];
  if (!jumped(leaf.old, leaf.new, false)) return [];
  return [checkIssue(SEMANTIC_THRESHOLD_JUMP, unit, leaf.path, `${leaf.path} changed from ${leaf.old} to ${leaf.new} (more than half)`)];
}

// ---- keywords ---------------------------------------------------------------------------------------------------------

// A path part in brackets, escapes included (`occasions[occasion=Mother\'s Day]`, a name may hold `\]`).
const ELEMENT = String.raw`\[(?:[^\]\\]|\\.)*\]`;
const LIST = String.raw`(?:^|\.)(?:keywords|exclude_keywords)`;
/** One word of a keyword list, ending the path (`…keywords[=ab]`; a note on its decision is `…keywords[=ab].decision.note`, not this). */
const WORD_OF_LIST = new RegExp(`${LIST}${ELEMENT}$`);
const WHOLE_LIST = new RegExp(`${LIST}$`);
const OCCASION = new RegExp(`^occasions${ELEMENT}$`);
const EDGE_CASE = new RegExp(`^title_edge_cases${ELEMENT}$`);
const TITLE_VARIANT = new RegExp(`^price\\.title_variants${ELEMENT}$`);

/** A word list as plain words (a word may be written `{ value, decision }`). */
const wordsOf = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is TextItem => typeof x === 'string' || (isObject(x) && typeof x.value === 'string')).map(textValue) : [];
const keywordOf = (v: unknown): string[] => (isObject(v) && typeof v.keyword === 'string' ? [v.keyword] : []);

/** The keywords a leaf holds on ONE side (`value` is its old or its new value): a word, a whole list, or a whole entry that carries keywords. */
function keywordsAt(unit: string, path: string, value: unknown): string[] {
  if (value === undefined) return [];
  if (unit === 'shared/seasons') {
    if (WORD_OF_LIST.test(path)) return wordsOf([value]);
    if (WHOLE_LIST.test(path)) return wordsOf(value);
    if (OCCASION.test(path) && isObject(value)) return [...wordsOf(value.keywords), ...wordsOf(value.exclude_keywords)];
  }
  if (unit === 'shared/title-keywords' && EDGE_CASE.test(path)) return keywordOf(value);
  if (unit.startsWith('product-types/') && TITLE_VARIANT.test(path)) return keywordOf(value);
  return [];
}

/**
 * The short keywords that are really new in a unit: the words each leaf has now and had not, less the words the change took away
 * elsewhere in the same unit (an element whose key was edited is one removed and one added: its old words are not new).
 */
function shortKeywords(unit: string, leaves: readonly UnitDiffLeaf[]): RuleIssue[] {
  const gone = new Set(leaves.flatMap((l) => keywordsAt(unit, l.path, l.old).filter((w) => !keywordsAt(unit, l.path, l.new).includes(w))));
  return leaves.flatMap((leaf) => {
    const before = keywordsAt(unit, leaf.path, leaf.old);
    const short = keywordsAt(unit, leaf.path, leaf.new)
      .filter((w) => !before.includes(w) && !gone.has(w))
      .map((w) => w.trim())
      .filter((w) => w.length > 0 && w.length <= SHORT_KEYWORD_MAX_LENGTH);
    if (!short.length) return [];
    return [checkIssue(SEMANTIC_KEYWORD_SHORT, unit, leaf.path, `keyword added with ${SHORT_KEYWORD_MAX_LENGTH} characters or fewer: ${short.map((w) => JSON.stringify(w)).join(', ')}`)];
  });
}

/** The warnings by meaning of a change, from its difference (in the difference's order). */
export const semanticWarnings = (diff: readonly UnitDiff[]): RuleIssue[] =>
  diff.flatMap(({ unit, leaves }) => [
    ...leaves.flatMap((leaf) => [...priceJump(unit, leaf), ...thresholdJump(unit, leaf)]),
    ...shortKeywords(unit, leaves),
  ]);
