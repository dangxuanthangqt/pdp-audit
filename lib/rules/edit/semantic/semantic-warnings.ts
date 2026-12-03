// Warnings by meaning (plan 261202-2229 phase 11): a value the schema allows but that is probably a slip. A person who does
// not know the file format most often types a valid but silly value (a zero too many or too few), and the structure checks
// cannot see it. Three of them, each on what the change TOUCHED only (read from the difference, so rules nobody changed say
// nothing, and importing a file as it is adds nothing):
//   SEMANTIC_PRICE_JUMP      a price that moved by more than half of its old value, or is 0
//   SEMANTIC_THRESHOLD_JUMP  a number of shared/thresholds that moved by more than half
//   SEMANTIC_KEYWORD_SHORT   a keyword just added with 3 characters or fewer
// They are warnings: shown in the review next to the other warnings, never blocking (apply reads `canApply`). Pure: a
// function of the difference. The limits are in semantic-thresholds.ts.

import { checkIssue } from '../../standard/issue-severity';
import { SEMANTIC_KEYWORD_SHORT, SEMANTIC_PRICE_JUMP, SEMANTIC_THRESHOLD_JUMP, type RuleIssue } from '../../rule-issue';
import type { UnitDiff, UnitDiffLeaf } from '../rule-change-diff';
import { JUMP_RATIO, SHORT_KEYWORD_MAX_LENGTH, THRESHOLD_FIELDS } from './semantic-thresholds';

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isOldNew = (v: unknown): v is { old: number; new: number } => typeof v === 'object' && v !== null && isNumber((v as { old?: unknown }).old) && isNumber((v as { new?: unknown }).new);
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** The old/new numbers a changed price leaf holds: a number, or an `{ old, new }` pair compared part by part. */
function amountPairs(was: unknown, now: unknown): [before: number | undefined, after: number][] {
  if (isNumber(now) && (was === undefined || isNumber(was))) return [[was, now]];
  if (isOldNew(now) && was === undefined) return [[undefined, now.old], [undefined, now.new]];
  if (isOldNew(now) && isOldNew(was)) return [[was.old, now.old], [was.new, now.new]];
  return [];
}

/** More than `JUMP_RATIO` of the old value, in either direction; a price of 0 always counts. */
const jumped = (before: number | undefined, after: number, zeroCounts: boolean): boolean =>
  (zeroCounts && after === 0) || (before !== undefined && before > 0 && Math.abs(after - before) / before > JUMP_RATIO);

/** A price amount of a product type: `price.prices.license`, `price.packs[size=3].non_license`, the `.new` of an old / new pair. */
const PRICE_AMOUNT = /^price\..*\.(?:non_license|license|old|new)$/;
const isPriceLeaf = (unit: string, path: string): boolean => unit.startsWith('product-types/') && PRICE_AMOUNT.test(path);

function priceJump(unit: string, leaf: UnitDiffLeaf): RuleIssue[] {
  if (!isPriceLeaf(unit, leaf.path)) return [];
  const hit = amountPairs(leaf.old, leaf.new).find(([before, after]) => jumped(before, after, true));
  if (!hit) return [];
  const from = hit[0] === undefined ? 'no price' : String(hit[0]);
  return [checkIssue(SEMANTIC_PRICE_JUMP, unit, leaf.path, `price changed from ${from} to ${hit[1]} (more than half, or zero)`)];
}

function thresholdJump(unit: string, leaf: UnitDiffLeaf): RuleIssue[] {
  if (unit !== 'shared/thresholds' || !THRESHOLD_FIELDS.includes(leaf.path) || !isNumber(leaf.old) || !isNumber(leaf.new)) return [];
  if (!jumped(leaf.old, leaf.new, false)) return [];
  return [checkIssue(SEMANTIC_THRESHOLD_JUMP, unit, leaf.path, `${leaf.path} changed from ${leaf.old} to ${leaf.new} (more than half)`)];
}

// A path part in brackets, escapes included (`occasions[occasion=Mother\'s Day]`, a name may hold `\]`).
const ELEMENT = String.raw`\[(?:[^\]\\]|\\.)*\]`;
const WORD_OF_LIST = /(?:^|\.)(?:keywords|exclude_keywords)\[=/;
const WHOLE_LIST = /(?:^|\.)(?:keywords|exclude_keywords)$/;
const ADDED_OCCASION = new RegExp(`^occasions${ELEMENT}$`);
const ADDED_EDGE_CASE = new RegExp(`^title_edge_cases${ELEMENT}$`);
const ADDED_TITLE_VARIANT = new RegExp(`^price\\.title_variants${ELEMENT}$`);

/** The keywords a leaf ADDED (a word of a list, a whole list, or a whole entry that carries keywords). */
function addedKeywords(unit: string, leaf: UnitDiffLeaf): string[] {
  const { path, old: was, new: now } = leaf;
  if (unit === 'shared/seasons') {
    if (WORD_OF_LIST.test(path) && was === undefined && typeof now === 'string') return [now];
    if (WHOLE_LIST.test(path)) return strings(now).filter((w) => !strings(was).includes(w));
    if (ADDED_OCCASION.test(path) && was === undefined && isObject(now)) return [...strings(now.keywords), ...strings(now.exclude_keywords)];
  }
  if (unit === 'shared/title-keywords' && ADDED_EDGE_CASE.test(path) && was === undefined && isObject(now)) return strings([now.keyword]);
  if (unit.startsWith('product-types/') && ADDED_TITLE_VARIANT.test(path) && was === undefined && isObject(now)) return strings([now.keyword]);
  return [];
}

function shortKeyword(unit: string, leaf: UnitDiffLeaf): RuleIssue[] {
  const short = addedKeywords(unit, leaf).map((w) => w.trim()).filter((w) => w.length > 0 && w.length <= SHORT_KEYWORD_MAX_LENGTH);
  if (!short.length) return [];
  return [checkIssue(SEMANTIC_KEYWORD_SHORT, unit, leaf.path, `keyword added with ${SHORT_KEYWORD_MAX_LENGTH} characters or fewer: ${short.map((w) => JSON.stringify(w)).join(', ')}`)];
}

/** The warnings by meaning of a change, from its difference (in the difference's order). */
export const semanticWarnings = (diff: readonly UnitDiff[]): RuleIssue[] =>
  diff.flatMap(({ unit, leaves }) => leaves.flatMap((leaf) => [...priceJump(unit, leaf), ...thresholdJump(unit, leaf), ...shortKeyword(unit, leaf)]));
