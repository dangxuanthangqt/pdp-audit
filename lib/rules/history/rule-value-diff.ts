// Deep diff of two rule values (unit payloads), as the history stores it: one entry per changed leaf, with its path
// (rule-path.ts grammar). Paths are kept for good, so how each list is addressed is fixed by the tables below:
//
//   keyed lists (KEYED_LISTS)  element by its natural key fields: `packs[size=3,subtype=light_up]`
//   word lists (WORD_LISTS)    element by the word (a string or `{value, decision}`): `keywords[=christmas]`
//   any other list             element by index when both lists have the same length, else the whole list
//
// Order of a keyed or word list is meaningful (season results follow `occasions`, bubbles follow `children`, pack
// choice follows `packs`): when the keys present on both sides are in another order, the change is ONE entry for the
// whole list (old and new list) and nothing inside it. A repeated key or an element without its key also makes the
// list change as a whole. Inserting or removing an element is one entry for that element; later elements do not move.
// An added or removed element also records its index (`newPosition` in the new list, `oldPosition` in the old one),
// so the change set can be replayed exactly: drop the removed elements, then insert the added ones in ascending
// `newPosition`. Every other change has no position (a leaf, a map entry, a whole list, a whole unit).
// Maps (`pattern_sets`, `variants`, `by_variant_keyword`) are objects: their key order is never a change.
// `undefined` = absent (a key with an undefined value counts as absent); `null` is a value.

import { textValue, type TextItem } from '../decision-schema';
import { formatRulePath, type RulePathSegment } from './rule-path';

export interface RuleValueChange {
  readonly path: string;
  /** `undefined` = the value was absent (added). */
  readonly old: unknown;
  /** `undefined` = the value is now absent (removed). */
  readonly new: unknown;
  /** Index in the old list of a removed element of a keyed or word list. */
  readonly oldPosition?: number;
  /** Index in the new list of an added element of a keyed or word list. */
  readonly newPosition?: number;
}

/** List name → its natural key fields, in path order. Names are unique across the model's units. */
export const KEYED_LISTS: Readonly<Record<string, readonly string[]>> = {
  packs: ['size', 'subtype'],
  by_pack_size: ['size'],
  fixed_by_pack_size: ['size'],
  manual_prices: ['license', 'price'],
  title_variants: ['keyword'],
  card_bouquet_bundles: ['card', 'bouquet'],
  title_edge_cases: ['keyword'],
  columns: ['field'],
  occasions: ['occasion'],
  parents: ['parent'],
  children: ['handle'],
  trademarks: ['word'],
  recipients: ['recipient'],
};

/** Lists of words (string or `{value, decision}`) or name patterns, addressed by the word itself. */
export const WORD_LISTS: ReadonlySet<string> = new Set([
  'keywords',
  'exclude_keywords',
  'excluded',
  'google',
  'hebcal',
  'nager_sg',
  'patterns',
  'brand_words',
  'description_words',
  'capitalization_whitelist',
  'language_prefixes',
  'words',
]);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
/** Own property only: a map key may be `constructor` or `toString`. */
const own = (o: Obj, k: string): unknown => (Object.hasOwn(o, k) ? o[k] : undefined);
const keyText = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : JSON.stringify(v));

/** Structural equality of JSON values; object key order and undefined-valued keys do not count. */
export function sameRuleValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => sameRuleValue(x, b[i]));
  }
  if (isObj(a) && isObj(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every((k) => sameRuleValue(own(a, k), own(b, k)));
  }
  return a === b;
}

/** The selector of a list element, or null when the element has no usable key. */
export function selectorOf(listName: string | undefined, element: unknown): RulePathSegment | null {
  if (listName === undefined) return null;
  const fields = KEYED_LISTS[listName];
  if (fields) {
    if (!isObj(element)) return null;
    const match = fields.filter((f) => own(element, f) !== undefined).map((f) => [f, keyText(own(element, f))] as const);
    return match.length ? { match } : null;
  }
  if (!WORD_LISTS.has(listName)) return null;
  if (typeof element === 'string') return { value: element };
  return isObj(element) && typeof own(element, 'value') === 'string' ? { value: textValue(element as TextItem) } : null;
}

function diffList(out: RuleValueChange[], at: RulePathSegment[], a: unknown[], b: unknown[]): void {
  const whole = (): void => {
    out.push({ path: formatRulePath(at), old: a, new: b });
  };
  const last = at[at.length - 1];
  const name = last && 'key' in last ? last.key : undefined;
  const keyed = KEYED_LISTS[name ?? ''] !== undefined || WORD_LISTS.has(name ?? '');
  if (!keyed) {
    if (a.length !== b.length) return whole();
    a.forEach((x, i) => diffInto(out, [...at, { index: i }], x, b[i]));
    return;
  }
  const entries = (list: unknown[]) => list.map((el) => ({ el, sel: selectorOf(name, el) }));
  const ea = entries(a);
  const eb = entries(b);
  const keysA = ea.map((e) => e.sel && formatRulePath([e.sel]));
  const keysB = eb.map((e) => e.sel && formatRulePath([e.sel]));
  const unusable = (keys: (string | null)[]) => keys.includes(null) || new Set(keys).size !== keys.length;
  if (unusable(keysA) || unusable(keysB)) return whole();
  const inA = new Set(keysA);
  const inB = new Set(keysB);
  const commonA = keysA.filter((k) => inB.has(k));
  const commonB = keysB.filter((k) => inA.has(k));
  if (commonA.some((k, i) => k !== commonB[i])) return whole();
  ea.forEach((e, i) => {
    if (!inB.has(keysA[i]!)) out.push({ path: formatRulePath([...at, e.sel!]), old: e.el, new: undefined, oldPosition: i });
  });
  eb.forEach((e, i) => {
    const j = keysA.indexOf(keysB[i]!);
    if (j < 0) out.push({ path: formatRulePath([...at, e.sel!]), old: undefined, new: e.el, newPosition: i });
    else diffInto(out, [...at, e.sel!], ea[j]!.el, e.el);
  });
}

function diffInto(out: RuleValueChange[], at: RulePathSegment[], a: unknown, b: unknown): void {
  if (a === undefined && b === undefined) return;
  if (isObj(a) && isObj(b)) {
    const keys = [...Object.keys(a), ...Object.keys(b).filter((k) => !Object.hasOwn(a, k))];
    for (const k of keys) diffInto(out, [...at, { key: k }], own(a, k), own(b, k));
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (!sameRuleValue(a, b)) diffList(out, at, a, b);
    return;
  }
  if (!sameRuleValue(a, b)) out.push({ path: formatRulePath(at), old: a, new: b });
}

/** Every changed leaf from `before` to `after`; `at` = where both values sit (default: the unit itself). */
export function diffRuleValues(before: unknown, after: unknown, at: readonly RulePathSegment[] = []): RuleValueChange[] {
  const out: RuleValueChange[] = [];
  diffInto(out, [...at], before, after);
  return out;
}
