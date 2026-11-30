// Python 3.12 `str` methods that JavaScript gets subtly wrong. Facts: tests/fixtures/golden/pycompat-cases.json
// (`str_methods`). Python counts and indexes code points, never UTF-16 units.

/**
 * Characters Python `str.isspace()` / `str.split()` / `str.strip()` / regex `\s` treat as whitespace
 * (`Py_UNICODE_ISSPACE`). Differs from JS `\s` / `trim()`: includes U+001C–U+001F and U+0085, excludes U+FEFF.
 */
export const PY_WHITESPACE =
  '\t\n\v\f\r\x1c\x1d\x1e\x1f \x85\xa0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a' +
  '\u2028\u2029\u202f\u205f\u3000';

const WS = new Set(PY_WHITESPACE);
const LOWER = /\p{Lowercase}/u;
const UPPER = /\p{Uppercase}/u;
const TITLE = /\p{Lt}/u;
const ALPHA = /^\p{L}$/u;

export const isPySpaceChar = (ch: string): boolean => WS.has(ch);

/** `len(s)`: number of code points. */
export const pyLen = (s: string): number => [...s].length;

/** `str.lower()`: full lowercase mapping with the final-sigma rule (same tables as V8). */
export const pyStrLower = (s: string): string => s.toLowerCase();

/** `str.upper()`: full uppercase mapping (`ß` → `SS`). */
export const pyStrUpper = (s: string): string => s.toUpperCase();

/** `unicodedata.normalize("NFC", s)`. */
export const nfc = (s: string): string => s.normalize('NFC');

/** `str.isspace()`: non-empty and every character is Python whitespace. */
export function pyIsSpace(s: string): boolean {
  if (s === '') return false;
  for (const ch of s) if (!WS.has(ch)) return false;
  return true;
}

/** `str.isascii()`: every code point < 128 (true for ""). */
export function pyIsAscii(s: string): boolean {
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 0x7f) return false;
  return true;
}

/** `str.isalpha()`: non-empty and every code point is a letter (categories Lu, Ll, Lt, Lm, Lo). */
export function pyIsAlpha(s: string): boolean {
  if (s === '') return false;
  for (const ch of s) if (!ALPHA.test(ch)) return false;
  return true;
}

/** `str.isupper()`: at least one cased character, none lowercase or titlecase. */
export function pyIsUpper(s: string): boolean {
  let cased = false;
  for (const ch of s) {
    if (LOWER.test(ch) || TITLE.test(ch)) return false;
    if (UPPER.test(ch)) cased = true;
  }
  return cased;
}

/** `str.islower()`: at least one cased character, none uppercase or titlecase. */
export function pyIsLower(s: string): boolean {
  let cased = false;
  for (const ch of s) {
    if (UPPER.test(ch) || TITLE.test(ch)) return false;
    if (LOWER.test(ch)) cased = true;
  }
  return cased;
}

function stripSet(chars: string | undefined): (ch: string) => boolean {
  if (chars === undefined) return isPySpaceChar;
  const set = new Set(chars);
  return (ch) => set.has(ch);
}

/** `str.lstrip(chars=None)`. */
export function pyLstrip(s: string, chars?: string): string {
  const drop = stripSet(chars);
  const cps = [...s];
  let i = 0;
  while (i < cps.length && drop(cps[i]!)) i++;
  return cps.slice(i).join('');
}

/** `str.rstrip(chars=None)`. */
export function pyRstrip(s: string, chars?: string): string {
  const drop = stripSet(chars);
  const cps = [...s];
  let j = cps.length;
  while (j > 0 && drop(cps[j - 1]!)) j--;
  return cps.slice(0, j).join('');
}

/** `str.strip(chars=None)`. */
export const pyStrip = (s: string, chars?: string): string => pyRstrip(pyLstrip(s, chars), chars);

/** `str.split()` with no separator: runs of Python whitespace, no empty strings. */
export function pySplitWs(s: string): string[] {
  const out: string[] = [];
  let cur = '';
  for (const ch of s) {
    if (WS.has(ch)) {
      if (cur) out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur) out.push(cur);
  return out;
}
