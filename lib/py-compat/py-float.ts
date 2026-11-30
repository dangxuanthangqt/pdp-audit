// Python float/int behaviour: `repr(float)`, `float(str)`, `int(str)`. JavaScript has one number type, so a value
// that Python holds as a float (`19.0`) is wrapped in PyFloat wherever the text form matters (json.dumps for
// fingerprints, reason text). Facts: tests/fixtures/golden/pycompat-cases.json `numbers`.

/** A number that Python holds as `float`: serialises as `19.0`, never `19`. */
export class PyFloat {
  constructor(readonly value: number) {}

  /** From Python `repr()` text, e.g. "19.0", "1e-07", "inf", "-inf", "nan". */
  static fromRepr(repr: string): PyFloat {
    return new PyFloat(pyFloatParse(repr));
  }

  valueOf(): number {
    return this.value;
  }

  toString(): string {
    return pyFloatRepr(this.value);
  }
}

/** Shortest round-trip digits and decimal exponent of |x| (x finite, non-zero). */
export function shortestDigits(x: number): { digits: string; exp: number } {
  const [mant, e] = Math.abs(x).toExponential().split('e') as [string, string];
  return { digits: mant.replace('.', ''), exp: Number(e) };
}

/** `repr(x)` for a Python float: "19.0", "0.1", "1e-05", "1e+16", "1.7976931348623157e+308", "-0.0", "inf". */
export function pyFloatRepr(x: number): string {
  if (Number.isNaN(x)) return 'nan';
  if (!Number.isFinite(x)) return x > 0 ? 'inf' : '-inf';
  if (x === 0) return Object.is(x, -0) ? '-0.0' : '0.0';
  const sign = x < 0 ? '-' : '';
  const { digits, exp } = shortestDigits(x);
  const decpt = exp + 1;
  if (decpt > -4 && decpt <= 16) {
    if (decpt <= 0) return `${sign}0.${'0'.repeat(-decpt)}${digits}`;
    if (decpt >= digits.length) return `${sign}${digits}${'0'.repeat(decpt - digits.length)}.0`;
    return `${sign}${digits.slice(0, decpt)}.${digits.slice(decpt)}`;
  }
  const mant = digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits;
  const e = Math.abs(exp);
  return `${sign}${mant}e${exp < 0 ? '-' : '+'}${e < 10 ? '0' : ''}${e}`;
}

const ASCII_SPACE = /^[ \t\n\r\v\f]+|[ \t\n\r\v\f]+$/g;
const PY_SPACE = /[\t\n\v\f\r\x1c-\x1f \x85\xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/u;
const DECIMAL = /\p{Nd}/u;

/**
 * `_PyUnicode_TransformDecimalAndSpaceToASCII`: Unicode whitespace → " ", any decimal digit (Nd) → its ASCII
 * digit, other non-ASCII → "?" (which then fails to parse), then strip ASCII whitespace.
 */
function toAsciiNumberText(s: string): string {
  let out = '';
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (cp < 127) out += ch;
    else if (PY_SPACE.test(ch)) out += ' ';
    else if (DECIMAL.test(ch)) out += String(decimalValue(cp));
    else out += '?';
  }
  return out.replace(ASCII_SPACE, '');
}

/**
 * Digit value of a Unicode decimal digit. Nd characters come in runs made of whole blocks of ten ("0".."9", some
 * scripts have several blocks back to back), so the value is the distance from the run start modulo 10.
 */
function decimalValue(cp: number): number {
  let start = cp;
  while (start > 0 && DECIMAL.test(String.fromCodePoint(start - 1))) start--;
  return (cp - start) % 10;
}

/** Python allows single underscores between digits only ("1_000", "1_0.0_1"), never at an edge or doubled. */
function dropUnderscores(s: string): string | null {
  if (!s.includes('_')) return s;
  if (!/^[^_]*(?:(?<=\d)_(?=\d)[^_]*)*$/.test(s)) return null;
  return s.replaceAll('_', '');
}

const FLOAT_TEXT = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const SPECIAL = /^([+-]?)(inf|infinity|nan)$/i;

/** `float(s)` for a str argument. Throws a ValueError-like Error when Python would. */
export function pyFloatParse(s: string): number {
  const t = dropUnderscores(toAsciiNumberText(s));
  if (t !== null) {
    const sp = SPECIAL.exec(t);
    if (sp) return sp[2]!.toLowerCase() === 'nan' ? NaN : sp[1] === '-' ? -Infinity : Infinity;
    if (FLOAT_TEXT.test(t)) return Number(t);
  }
  throw new Error(`ValueError: could not convert string to float: ${JSON.stringify(s)}`);
}

/** True when `float(s)` succeeds (the spell checker skips such tokens). */
export function isPyFloatParsable(s: string): boolean {
  try {
    pyFloatParse(s);
    return true;
  } catch {
    return false;
  }
}

/** `int(s)` for a str argument (base 10). Unicode decimal digits and underscores between digits are accepted. */
export function pyIntParse(s: string): number {
  const t = dropUnderscores(toAsciiNumberText(s));
  if (t === null || !/^[+-]?\d+$/.test(t)) {
    throw new Error(`ValueError: invalid literal for int() with base 10: ${JSON.stringify(s)}`);
  }
  return Number(t);
}
