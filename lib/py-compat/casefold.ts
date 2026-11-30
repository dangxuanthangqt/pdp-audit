// Python `str.casefold()` (Unicode full case folding, CaseFolding.txt status C + F). JavaScript has no casefold:
// `toLowerCase()` keeps `ß`, `ﬁ`, `ς` and applies the final-sigma rule, so `"ΣΑΣ"` would fold to `"σας"`
// instead of Python's `"σασ"`. Folding one code point at a time through lower → upper → lower gives the full
// fold for every character except the few listed below.

const cache = new Map<string, string>();

/** Code points whose fold is not lower(upper(lower(c))). */
function exceptional(cp: number): string | undefined {
  // U+0131 dotless i: only a Turkic (T) folding exists, which Python does not apply.
  if (cp === 0x131) return 'ı';
  // Cherokee: small letters fold to the capital letters (U+13A0–), unlike every other script.
  if (cp >= 0x13f8 && cp <= 0x13fd) return String.fromCodePoint(cp - 8);
  if (cp >= 0xab70 && cp <= 0xabbf) return String.fromCodePoint(cp - 0xab70 + 0x13a0);
  if ((cp >= 0x13a0 && cp <= 0x13f5)) return String.fromCodePoint(cp);
  return undefined;
}

function foldChar(ch: string): string {
  let f = cache.get(ch);
  if (f === undefined) {
    f = exceptional(ch.codePointAt(0)!) ?? ch.toLowerCase().toUpperCase().toLowerCase();
    cache.set(ch, f);
  }
  return f;
}

/** `str.casefold()`. */
export function casefold(s: string): string {
  let out = '';
  for (const ch of s) out += ch.charCodeAt(0) < 0x80 ? ch.toLowerCase() : foldChar(ch);
  return out;
}
