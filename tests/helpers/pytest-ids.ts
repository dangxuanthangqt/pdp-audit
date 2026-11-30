// Titles of ported tests are the original pytest node ids: `[py:tests/test_price.py::test_advent[...]]`.
// Parametrized ids (with pytest's escaping, e.g. `Card™`) are read from the golden list instead of being
// retyped, and paired with the parameter rows in order (pytest generates them in parametrize order).

import fs from 'node:fs';
import path from 'node:path';
import { GOLDEN_DIR } from './golden-fixtures';

let cache: string[] | undefined;

/** All 249 node ids of tests/fixtures/golden/pytest-ids.txt, in collection order. */
export function allPytestIds(): string[] {
  cache ??= fs.readFileSync(path.join(GOLDEN_DIR, 'pytest-ids.txt'), 'utf8').split('\n').filter(Boolean);
  return cache;
}

/** Test title for a node id. */
export const py = (nodeId: string): string => `[py:${nodeId}]`;

/** pytest's id text for a str parameter: non-ASCII as \xNN / \uNNNN / \UNNNNNNNN, like `ascii()`. */
export function pytestEscape(s: string): string {
  let out = '';
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (cp < 0x80) out += ch;
    else if (cp < 0x100) out += `\\x${cp.toString(16).padStart(2, '0')}`;
    else if (cp < 0x10000) out += `\\u${cp.toString(16).padStart(4, '0')}`;
    else out += `\\U${cp.toString(16).padStart(8, '0')}`;
  }
  return out;
}

/**
 * Pair the parametrized node ids of `testFunction` ("tests/test_price.py::test_advent") with `rows`, in order.
 * Throws at collection when the counts differ, or when a row's first string parameter is not in its id (rows out
 * of order). Returns `[title, ...row]` tuples for `it.each`.
 */
export function withPytestIds<R extends readonly unknown[]>(testFunction: string, rows: readonly R[]): [string, ...R][] {
  const ids = allPytestIds().filter((id) => id.startsWith(`${testFunction}[`));
  if (ids.length !== rows.length) {
    throw new Error(`${testFunction}: ${rows.length} parameter rows but ${ids.length} pytest ids`);
  }
  return rows.map((row, i) => {
    const first = row.find((v): v is string => typeof v === 'string');
    if (first !== undefined && !ids[i]!.includes(pytestEscape(first))) {
      throw new Error(`${testFunction}: row ${i} (${JSON.stringify(first)}) does not match id ${ids[i]}`);
    }
    return [py(ids[i]!), ...row];
  });
}
