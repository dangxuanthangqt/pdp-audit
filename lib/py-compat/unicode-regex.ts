// Translate a Python `re` pattern (str, Unicode semantics) to an equivalent JavaScript RegExp (`v` flag).
// Python differs from JS on: \w \d \s \b (Unicode-wide in Python, ASCII in JS), `.` (only \n is excluded),
// `$` (also matches before a final \n), MULTILINE `^`/`$` (only \n is a line break), and escapes JS rejects in
// Unicode mode (`\-`, `\#`, `\ ` from re.escape). Facts: pycompat-cases.json `regex_battery`, `rules`.
// Supported: everything the Python tool uses; anything else throws instead of silently changing meaning.

import { PY_WHITESPACE } from './str-methods';

export const PY_RE = { IGNORECASE: 2, LOCALE: 4, MULTILINE: 8, DOTALL: 16, UNICODE: 32, VERBOSE: 64, ASCII: 256 } as const;

/** Python `\w` (str.isalnum() or "_") as JS class members. */
export const U_WORD_CHARS = '\\p{L}\\p{N}_';
/** A Python word character. */
export const uWordChar = `[${U_WORD_CHARS}]`;
/** Python `\b`: between a word and a non-word character (Unicode). */
export const uWordBoundary = `(?:(?<=${uWordChar})(?!${uWordChar})|(?<!${uWordChar})(?=${uWordChar}))`;
const uNotBoundary = `(?:(?<=${uWordChar})(?=${uWordChar})|(?<!${uWordChar})(?!${uWordChar}))`;
const WS = [...PY_WHITESPACE].map((c) => `\\u{${c.codePointAt(0)!.toString(16)}}`).join('');
const END = '(?![\\s\\S])';

const JS_SYNTAX = new Set('^$\\.*+?()[]{}|/');
const V_CLASS_ESCAPE = new Set('()[]{}/-\\|&!#%,:;<=>@`~^$.*+?');
const lit = (ch: string): string => (JS_SYNTAX.has(ch) ? `\\${ch}` : ch);
const classLit = (ch: string): string => (V_CLASS_ESCAPE.has(ch) ? `\\${ch}` : ch);
const SIMPLE: Record<string, string> = { n: '\n', t: '\t', r: '\r', f: '\f', v: '\v', a: '\x07' };

interface Esc {
  out: string;
  len: number;
  char?: string; // the escape is one literal character (usable as a class range endpoint)
}

/** One escape `\X…` at chars[i] (chars[i] === "\\"). */
function escape(chars: string[], i: number, inClass: boolean): Esc {
  const c = chars[i + 1];
  if (c === undefined) throw new SyntaxError('bad escape (end of pattern)');
  const hex = (n: number): Esc => {
    const h = chars.slice(i + 2, i + 2 + n).join('');
    if (!new RegExp(`^[0-9a-fA-F]{${n}}$`).test(h)) throw new SyntaxError(`bad escape \\${c}${h}`);
    const ch = String.fromCodePoint(parseInt(h, 16));
    return { out: inClass ? classLit(ch) : lit(ch), len: 2 + n, char: ch };
  };
  switch (c) {
    case 'd': return { out: '\\p{Nd}', len: 2 };
    case 'D': return { out: '\\P{Nd}', len: 2 };
    case 'w': return { out: inClass ? U_WORD_CHARS : uWordChar, len: 2 };
    case 'W': return { out: `[^${U_WORD_CHARS}]`, len: 2 };
    case 's': return { out: inClass ? WS : `[${WS}]`, len: 2 };
    case 'S': return { out: `[^${WS}]`, len: 2 };
    case 'b': return inClass ? { out: '\\x08', len: 2, char: '\b' } : { out: uWordBoundary, len: 2 };
    case 'B': if (!inClass) return { out: uNotBoundary, len: 2 }; break;
    case 'A': if (!inClass) return { out: '(?<![\\s\\S])', len: 2 }; break;
    case 'Z': if (!inClass) return { out: END, len: 2 }; break;
    case 'x': return hex(2);
    case 'u': return hex(4);
    case 'U': return hex(8);
  }
  if (c in SIMPLE) return { out: `\\${c === 'a' ? 'x07' : c}`, len: 2, char: SIMPLE[c] };
  if (/[1-9]/.test(c) && !inClass) {
    const m = /^\d{1,2}/.exec(chars.slice(i + 1, i + 3).join(''))!;
    return { out: `\\${m[0]}`, len: 1 + m[0].length };
  }
  if (/[0-9A-Za-z]/.test(c)) throw new SyntaxError(`unsupported escape \\${c}`);
  return { out: inClass ? classLit(c) : lit(c), len: 2, char: c };
}

/** `[...]` starting at chars[i]; returns the JS class and the index after `]`. */
function charClass(chars: string[], i: number): { out: string; next: number } {
  let j = i + 1;
  let neg = '';
  if (chars[j] === '^') { neg = '^'; j++; }
  const parts: string[] = [];
  let first = true;
  while (j < chars.length && (chars[j] !== ']' || first)) {
    first = false;
    let start: Esc;
    if (chars[j] === '\\') start = escape(chars, j, true);
    else start = { out: classLit(chars[j]!), len: 1, char: chars[j] };
    j += start.len;
    if (start.char !== undefined && chars[j] === '-' && chars[j + 1] !== undefined && chars[j + 1] !== ']') {
      const end = chars[j + 1] === '\\' ? escape(chars, j + 1, true) : { out: classLit(chars[j + 1]!), len: 1, char: chars[j + 1] };
      if (end.char === undefined) throw new SyntaxError('bad character range');
      parts.push(`${start.out}-${end.out}`);
      j += 1 + end.len;
    } else {
      parts.push(start.out);
    }
  }
  if (j >= chars.length) throw new SyntaxError('unterminated character set');
  return { out: `[${neg}${parts.join('')}]`, next: j + 1 };
}

/** `(?…` group openers. */
function groupOpen(chars: string[], i: number): { out: string; len: number } {
  const ahead = chars.slice(i, i + 4).join('');
  for (const g of ['(?:', '(?=', '(?!', '(?<=', '(?<!']) if (ahead.startsWith(g)) return { out: g, len: g.length };
  const named = /^\(\?P<([A-Za-z_]\w*)>/.exec(chars.slice(i, i + 40).join(''));
  if (named) return { out: `(?<${named[1]}>`, len: named[0].length };
  throw new SyntaxError(`unsupported group ${ahead}`);
}

function leadingFlags(pattern: string): { body: string; flags: number } {
  const m = /^\(\?([aiLmsux]+)\)/.exec(pattern);
  if (!m) return { body: pattern, flags: 0 };
  const map: Record<string, number> = { i: PY_RE.IGNORECASE, m: PY_RE.MULTILINE, s: PY_RE.DOTALL, u: PY_RE.UNICODE, x: PY_RE.VERBOSE, a: PY_RE.ASCII, L: PY_RE.LOCALE };
  return { body: pattern.slice(m[0].length), flags: [...m[1]!].reduce((f, c) => f | map[c]!, 0) };
}

/** Python pattern + flags → JS source and flags (always `v`; `i` for IGNORECASE). */
export function translatePyRegex(pattern: string, pyFlags = 0): { source: string; flags: string } {
  const { body, flags: inline } = leadingFlags(pattern);
  const flags = pyFlags | inline;
  if (flags & (PY_RE.VERBOSE | PY_RE.ASCII | PY_RE.LOCALE)) throw new SyntaxError('VERBOSE/ASCII/LOCALE flags are not supported');
  const multi = (flags & PY_RE.MULTILINE) !== 0;
  const chars = [...body];
  let out = '';
  for (let i = 0; i < chars.length; ) {
    const ch = chars[i]!;
    if (ch === '\\') { const e = escape(chars, i, false); out += e.out; i += e.len; continue; }
    if (ch === '[') { const c = charClass(chars, i); out += c.out; i = c.next; continue; }
    if (ch === '(' && chars[i + 1] === '?') { const g = groupOpen(chars, i); out += g.out; i += g.len; continue; }
    if (ch === '{') {
      const q = /^\{(\d*)(,?)(\d*)\}/.exec(chars.slice(i, i + 24).join(''));
      if (q && (q[1] || q[3])) { out += `{${q[1] || '0'}${q[2]}${q[3]}}`; i += q[0].length; continue; }
      out += '\\{'; i++; continue;
    }
    if (ch === '.') out += flags & PY_RE.DOTALL ? '[\\s\\S]' : '[^\\n]';
    else if (ch === '^') out += multi ? '(?<![^\\n])' : '^';
    else if (ch === '$') out += multi ? `(?=\\n|${END})` : `(?=\\n?${END})`;
    else if (ch === '}' || ch === ']') out += `\\${ch}`;
    else out += ch;
    i++;
  }
  return { source: out, flags: `v${flags & PY_RE.IGNORECASE ? 'i' : ''}` };
}

const cache = new Map<string, RegExp>();

/** `re.compile(pattern, flags)` as a JS RegExp (cached; add `extraFlags` such as "g" or "y"). */
export function pyRegex(pattern: string, pyFlags = 0, extraFlags = ''): RegExp {
  const key = `${pyFlags}/${extraFlags}/${pattern}`;
  let rx = cache.get(key);
  if (!rx) {
    const t = translatePyRegex(pattern, pyFlags);
    rx = new RegExp(t.source, t.flags + extraFlags);
    cache.set(key, rx);
  }
  return rx;
}

const RE_ESCAPE = new Set('()[]{}?*+-|^$\\.&~# \t\n\r\v\f');

/** `re.escape(s)`. */
export const pyReEscape = (s: string): string => [...s].map((c) => (RE_ESCAPE.has(c) ? `\\${c}` : c)).join('');
