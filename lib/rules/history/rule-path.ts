// Path of a field inside a rule unit, as stored for good in `rule_changes.path`. These two functions are the ONLY place
// that builds or splits such a path; the key table that decides which selector a list gets is rule-value-diff.ts.
//
//   ''                                        the whole unit
//   price.prices.non_license                  object fields / map keys joined by `.`
//   seasons.range[1]                          element of a list without a key, by index
//   price.packs[size=3,subtype=light_up]      element of a keyed list, by its natural key fields (absent ones left out)
//   occasions[occasion=Easter].keywords[=egg] element of a word list, by the word itself
//
// Escapes, `\` first: in a key `\\` `\.` `\[` `\]` (a map key such as a `by_variant_keyword` key may hold any
// character); inside `[...]` `\\` `\]` `\,` `\=`. Everything else is kept as is, `.` `/` `’` `[` inside brackets
// included (the reader tracks the brackets): `occasions[occasion=St. Patrick’s Day]`.

export type RulePathSegment =
  | { readonly key: string }
  | { readonly index: number }
  | { readonly match: readonly (readonly [string, string])[] }
  | { readonly value: string };

export class RulePathError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RulePathError';
  }
}

const escapeKey = (s: string): string => s.replace(/[\\.[\]]/g, (c) => `\\${c}`);
const escapeInBrackets = (s: string): string => s.replace(/[\\\],=]/g, (c) => `\\${c}`);
const KEY_ESCAPES = new Set(['\\', '.', '[', ']']);
const BRACKET_ESCAPES = new Set(['\\', ']', ',', '=']);
const INDEX = /^(0|[1-9]\d*)$/;

function formatSegment(seg: RulePathSegment, first: boolean): string {
  if ('key' in seg) {
    if (!seg.key) throw new RulePathError('a key may not be empty');
    return (first ? '' : '.') + escapeKey(seg.key);
  }
  if ('index' in seg) {
    if (!Number.isInteger(seg.index) || seg.index < 0) throw new RulePathError(`bad list index ${seg.index}`);
    return `[${seg.index}]`;
  }
  if ('value' in seg) return `[=${escapeInBrackets(seg.value)}]`;
  if (seg.match.length === 0) throw new RulePathError('a keyed element needs at least one key field');
  const pairs = seg.match.map(([k, v]) => {
    if (!k) throw new RulePathError('a key field name may not be empty');
    return `${escapeInBrackets(k)}=${escapeInBrackets(v)}`;
  });
  return `[${pairs.join(',')}]`;
}

/** Segments → path text (canonical: parseRulePath gives the same segments back). */
export function formatRulePath(segments: readonly RulePathSegment[]): string {
  return segments.map((seg, i) => formatSegment(seg, i === 0)).join('');
}

class Reader {
  i = 0;
  constructor(readonly text: string) {}

  fail(why: string): never {
    throw new RulePathError(`bad rule path ${JSON.stringify(this.text)} at ${this.i}: ${why}`);
  }

  /** The character after a `\`, which must be one of `allowed`. */
  escaped(allowed: ReadonlySet<string>): string {
    const c = this.text[this.i + 1];
    if (c === undefined || !allowed.has(c)) this.fail('bad escape');
    this.i += 2;
    return c;
  }

  key(): RulePathSegment {
    let out = '';
    while (this.i < this.text.length) {
      const c = this.text[this.i]!;
      if (c === '.' || c === '[') break;
      if (c === ']') this.fail('unexpected "]" in a key (escape it as \\])');
      if (c === '\\') out += this.escaped(KEY_ESCAPES);
      else {
        out += c;
        this.i++;
      }
    }
    if (!out) this.fail('empty key');
    return { key: out };
  }

  bracket(): RulePathSegment {
    this.i++; // '['
    const pairs: { k: string; v: string | null }[] = [{ k: '', v: null }];
    for (;;) {
      const c = this.text[this.i];
      if (c === undefined) this.fail('unclosed "["');
      const cur = pairs[pairs.length - 1]!;
      if (c === ']') {
        this.i++;
        break;
      }
      if (c === ',') pairs.push({ k: '', v: null });
      else if (c === '=') {
        if (cur.v !== null) this.fail('second "=" in one key field (escape it as \\=)');
        cur.v = '';
      } else if (c === '\\') {
        const ch = this.escaped(BRACKET_ESCAPES);
        if (cur.v === null) cur.k += ch;
        else cur.v += ch;
        continue;
      } else if (cur.v === null) cur.k += c;
      else cur.v += c;
      this.i++;
    }
    const [only] = pairs;
    if (pairs.length === 1 && only!.v === null && INDEX.test(only!.k)) return { index: Number(only!.k) };
    if (pairs.length === 1 && only!.k === '' && only!.v !== null) return { value: only!.v };
    if (pairs.some((p) => p.v === null)) this.fail('expected [n], [=value] or [field=value,…]');
    if (pairs.some((p) => !p.k)) this.fail('empty key field name');
    return { match: pairs.map((p) => [p.k, p.v!] as const) };
  }
}

/** Path text → segments. Throws RulePathError on anything formatRulePath would not write. */
export function parseRulePath(text: string): RulePathSegment[] {
  const r = new Reader(text);
  const out: RulePathSegment[] = [];
  while (r.i < text.length) {
    const c = text[r.i];
    if (c === '[') {
      out.push(r.bracket());
      continue;
    }
    if (out.length > 0) {
      if (c !== '.') r.fail('expected "." or "["');
      r.i++;
    }
    out.push(r.key());
  }
  return out;
}
