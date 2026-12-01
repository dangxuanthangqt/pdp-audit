// Path of a problem inside a unit value, in the history's path grammar (rule-path.ts), so an issue and a change of
// `rule_changes` name one field the same way, and the path survives a reorder of the list (review of phase 05, W1).
// `parts` are the structured steps (a Zod issue path, or what a check builds): a string is an object key or map key,
// a number is a list index. A list element is written with the selector the history uses for it (rule-value-diff.ts:
// keyed lists by their key fields, word lists by the word) when that selector exists and is unique among the list's
// elements; otherwise by its index: a repeated key (exactly what a duplicate check reports), a missing key, a list
// without a key, or a value that is not there (the path still reads, by index).

import { formatRulePath, type RulePathSegment } from './rule-path';
import { selectorOf } from './rule-value-diff';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
const selectorText = (listName: string, element: unknown): string | null => {
  const sel = selectorOf(listName, element);
  return sel && formatRulePath([sel]);
};

function elementSegment(listName: string | undefined, list: unknown, index: number): RulePathSegment {
  if (listName === undefined || !Array.isArray(list)) return { index };
  const sel = selectorOf(listName, list[index]);
  if (!sel) return { index };
  const text = formatRulePath([sel]);
  const same = list.filter((el) => selectorText(listName, el) === text).length;
  return same === 1 ? sel : { index };
}

export function keyedIssuePath(value: unknown, parts: readonly PropertyKey[]): string {
  const segments: RulePathSegment[] = [];
  let current = value;
  let listName: string | undefined;
  for (const part of parts) {
    if (typeof part === 'number') {
      segments.push(elementSegment(listName, current, part));
      current = Array.isArray(current) ? current[part] : undefined;
      listName = undefined;
      continue;
    }
    const key = String(part);
    // An empty map key cannot be written in a path (the model refuses it, MapKey): the issue stays on the map.
    if (key) segments.push({ key });
    current = isObj(current) && Object.hasOwn(current, key) ? current[key] : undefined;
    listName = key;
  }
  return formatRulePath(segments);
}
