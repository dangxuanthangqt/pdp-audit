// Small pieces every compile step uses: an issue in a unit, a key written only when it has a value, word lists, and
// lists whose natural key becomes a map key in the old file (a key listed twice would silently lose an entry there).

import { textValue, type TextItem } from '../decision-schema';
import { COMPILED_SHAPE_INVALID, type RuleIssue } from '../rule-issue';

export const compileIssue = (unit: string, path: string, message: string, code: string = COMPILED_SHAPE_INVALID): RuleIssue => ({
  severity: 'error',
  code,
  unit,
  path,
  message,
});

/** `{ [key]: value }`, or `{}` when the value is undefined: the compiler never writes an `undefined` value. */
export const optionalKey = <K extends string, V>(key: K, value: V | undefined): { [P in K]?: V } =>
  (value === undefined ? {} : { [key]: value }) as { [P in K]?: V };

/** A word list → plain strings (decisions dropped); undefined stays undefined. */
export const wordList = (list: readonly TextItem[] | undefined): string[] | undefined => list?.map(textValue);

export interface KeyedListAt<K> {
  unit: string;
  listPath: string;
  keyField: string;
  /** Issue code of a repeated key (the phase 05 code for the same fault). */
  code: string;
  /** How the key reads in the message (default: JSON, e.g. `"Kwanzaa"`). */
  label?: (key: K) => string;
}

/**
 * `[key, item]` pairs in list order. A key seen before is reported at the later entry (`<listPath>[i].<keyField>`) and
 * that entry dropped, so the caller still builds a well-formed value while the compiler fails with the issue.
 */
export function uniqueKeyed<T, K>(items: readonly T[], keyOf: (item: T) => K, at: KeyedListAt<K>, issues: RuleIssue[]): [K, T][] {
  const label = at.label ?? ((k: K) => JSON.stringify(k));
  const seen = new Set<string>();
  const out: [K, T][] = [];
  items.forEach((item, i) => {
    const key = keyOf(item);
    const id = JSON.stringify(key);
    if (seen.has(id)) {
      issues.push(compileIssue(at.unit, `${at.listPath}[${i}].${at.keyField}`, `${label(key)} is listed twice`, at.code));
      return;
    }
    seen.add(id);
    out.push([key, item]);
  });
  return out;
}
