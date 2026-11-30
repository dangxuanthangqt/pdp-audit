// Python `re` call semantics on a RegExp from pyRegex(): match positions in CODE POINTS (Python str indices),
// unmatched groups as null (Python None), `match` anchored at 0, `fullmatch` over the whole string,
// `findall` returning group 0 / group 1 / tuples, and `sub` with Python replacement templates.

export interface PyMatch {
  /** Code-point offsets, as Python `m.start()` / `m.end()`. */
  start: number;
  end: number;
  /** `m.group(0)`. */
  text: string;
  /** `m.groups()`: null for a group that did not take part. */
  groups: (string | null)[];
  /** UTF-16 offset of the match, for slicing JS strings. */
  index: number;
}

const withFlags = (rx: RegExp, add: string): RegExp =>
  new RegExp(rx.source, [...new Set(rx.flags.replace(/[gy]/g, '') + add)].join(''));

/** Number of code points in s.slice(0, i). */
function cpOffset(s: string, i: number): number {
  let n = 0;
  for (let k = 0; k < i; k++, n++) {
    const c = s.charCodeAt(k);
    if (c >= 0xd800 && c <= 0xdbff && k + 1 < i) k++;
  }
  return n;
}

function toPyMatch(s: string, m: RegExpMatchArray): PyMatch {
  const index = m.index ?? 0;
  const start = cpOffset(s, index);
  return {
    start,
    end: start + [...m[0]].length,
    text: m[0],
    groups: m.slice(1).map((g) => g ?? null),
    index,
  };
}

/** `re.finditer` (empty matches next to a previous match are allowed, as in Python >= 3.7). */
export function pyFinditer(rx: RegExp, s: string): PyMatch[] {
  return [...s.matchAll(withFlags(rx, 'g'))].map((m) => toPyMatch(s, m));
}

/** `re.search`: first match anywhere, or null. */
export function pySearch(rx: RegExp, s: string): PyMatch | null {
  const m = withFlags(rx, '').exec(s);
  return m ? toPyMatch(s, m) : null;
}

/** `re.match`: a match starting at position 0, or null. */
export function pyMatch(rx: RegExp, s: string): PyMatch | null {
  const sticky = withFlags(rx, 'y');
  sticky.lastIndex = 0;
  const m = sticky.exec(s);
  return m ? toPyMatch(s, m) : null;
}

/** `re.fullmatch`: a match covering the whole string, or null. */
export function pyFullmatch(rx: RegExp, s: string): PyMatch | null {
  const full = new RegExp(`(?:${rx.source})(?![\\s\\S])`, [...new Set(rx.flags.replace(/[gy]/g, '') + 'y')].join(''));
  full.lastIndex = 0;
  const m = full.exec(s);
  return m ? toPyMatch(s, m) : null;
}

/** `re.findall`: strings when the pattern has 0 or 1 group, tuples (arrays) for more; missing groups are "". */
export function pyFindall(rx: RegExp, s: string): (string | string[])[] {
  return pyFinditer(rx, s).map((m) => {
    if (m.groups.length === 0) return m.text;
    if (m.groups.length === 1) return m.groups[0] ?? '';
    return m.groups.map((g) => g ?? '');
  });
}

/** Expand a Python replacement template: `\1`, `\g<1>`, `\g<name>`, `\n`, `\\`. */
function expandTemplate(template: string, m: RegExpMatchArray): string {
  return template.replace(/\\(?:g<(\w+)>|(\d{1,2})|([ntrfv\\]))/g, (_all, g: string, d: string, esc: string) => {
    if (esc) return esc === '\\' ? '\\' : ({ n: '\n', t: '\t', r: '\r', f: '\f', v: '\v' } as Record<string, string>)[esc]!;
    const ref = g ?? d;
    const val = /^\d+$/.test(ref) ? m[Number(ref)] : m.groups?.[ref];
    return val ?? '';
  });
}

/** `re.sub(pattern, repl, s, count=0)`; `repl` is a Python template string or a function of the match. */
export function pySub(rx: RegExp, repl: string | ((m: PyMatch) => string), s: string, count = 0): string {
  let out = '';
  let last = 0;
  let n = 0;
  for (const m of s.matchAll(withFlags(rx, 'g'))) {
    if (count > 0 && n >= count) break;
    out += s.slice(last, m.index) + (typeof repl === 'string' ? expandTemplate(repl, m) : repl(toPyMatch(s, m)));
    last = m.index + m[0].length;
    n++;
  }
  return out + s.slice(last);
}
