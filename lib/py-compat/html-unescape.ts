// Python `html.unescape` (CPython 3.12 Lib/html/__init__.py): parse.py:20 runs it on product description text.
//
// The entity table is `html.entities.html5` itself (2231 keys: "amp;" and the legacy no-semicolon "amp", ...),
// dumped to html5-entities.json with:
//   python3 -c "import json,html.entities as e;print(json.dumps(dict(sorted(e.html5.items())),separators=(',',':')))"
// so the "longest legacy prefix" behaviour (`&copyx` -> "©x", `&notit;` -> "¬it;") is Python's, not a browser's.

import html5Table from './html5-entities.json';

const HTML5: Readonly<Record<string, string>> = html5Table;
const has = (key: string): boolean => Object.hasOwn(HTML5, key);

/** `html._invalid_charrefs`: NUL, CR and the C1 range mapped as windows-1252 (the five unassigned ones map to themselves). */
const INVALID_CHARREFS: Readonly<Record<number, string>> = {
  0x00: '�', 0x0d: '\r', 0x80: '€', 0x81: '\x81', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…',
  0x86: '†', 0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ',
  0x8d: '\x8d', 0x8e: 'Ž', 0x8f: '\x8f', 0x90: '\x90', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”',
  0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›',
  0x9c: 'œ', 0x9d: '\x9d', 0x9e: 'ž', 0x9f: 'Ÿ',
};

/** `html._invalid_codepoints`: control characters and Unicode non-characters, dropped entirely. */
function isInvalidCodepoint(n: number): boolean {
  if ((n >= 0x1 && n <= 0x8) || n === 0xb || (n >= 0xe && n <= 0x1f) || (n >= 0x7f && n <= 0x9f)) return true;
  if (n >= 0xfdd0 && n <= 0xfdef) return true;
  return n <= 0x10ffff && (n & 0xfffe) === 0xfffe; // U+FFFE/U+FFFF of every plane
}

// `_charref`; the `u` flag makes {1,32} count code points like Python's str.
const CHARREF = /&(#[0-9]+;?|#[xX][0-9a-fA-F]+;?|[^\t\n\f <&#;]{1,32};?)/gu;

function replaceCharref(whole: string, body: string): string {
  if (body.startsWith('#')) {
    const hex = body[1] === 'x' || body[1] === 'X';
    const digits = body.slice(hex ? 2 : 1).replace(/;$/, '');
    const num = hex ? Number.parseInt(digits, 16) : Number.parseInt(digits, 10); // huge values become Infinity: still > 0x10FFFF
    const remapped = INVALID_CHARREFS[num];
    if (remapped !== undefined) return remapped;
    if ((num >= 0xd800 && num <= 0xdfff) || num > 0x10ffff) return '�';
    if (isInvalidCodepoint(num)) return '';
    return String.fromCodePoint(num);
  }
  if (has(body)) return HTML5[body]!; // with ";" or one of the legacy names that work without it
  // find the longest matching legacy prefix: `for x in range(len(s) - 1, 1, -1)`; length is counted in code points
  const points = Array.from(body);
  for (let x = points.length - 1; x > 1; x--) {
    const prefix = points.slice(0, x).join('');
    if (has(prefix)) return HTML5[prefix]! + points.slice(x).join('');
  }
  return whole;
}

/** `html.unescape(s)`. */
export function htmlUnescape(s: string): string {
  return s.includes('&') ? s.replace(CHARREF, replaceCharref) : s;
}
