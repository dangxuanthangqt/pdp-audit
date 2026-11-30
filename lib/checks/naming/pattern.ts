// N1 title patterns (Python `naming.compile_pattern`, `pattern_display`, `_literal_words`, `_word_rx`, `_fill_*`,
// `_show_expected`, `_strip_symbols`, `_edge`). Pattern tokens: {name}, {n}, {recipient}, [optional part].

import { pyFindall, pyMatch, pySub } from '@/lib/py-compat/regex-match';
import { pySplitWs } from '@/lib/py-compat/str-methods';
import { PY_RE, pyReEscape, pyRegex } from '@/lib/py-compat/unicode-regex';

/** `_TOKENS`: ASCII literals only, so a plain JS regex splits exactly like Python `re.split` with a capture group. */
const TOKENS = /(\{name\}|\{n\}|\{recipient\}|\[|\])/;
const TOKENS_G = new RegExp(TOKENS.source, 'g');

/** The Python regex source of `compile_pattern(pattern)` (`.pattern`). */
export function compilePatternSource(pattern: string): string {
  const out: string[] = [];
  for (const t of pattern.split(TOKENS)) {
    if (t === '{name}') out.push('(?=\\S)(.+?)');
    else if (t === '{n}') out.push('\\d+');
    else if (t === '{recipient}') out.push('(?=\\S)(.+)');
    else if (t === '[') out.push('(?:');
    else if (t === ']') out.push(')?');
    else if (t) out.push(pyReEscape(t));
  }
  return `^${out.join('')}$`;
}

/** `compile_pattern(pattern)`: the anchored title regex (Python semantics, see lib/py-compat/unicode-regex). */
export const compilePattern = (pattern: string, pyFlags = 0): RegExp => pyRegex(compilePatternSource(pattern), pyFlags);

/** `pattern_display`: "{name} Pop-Up Card" → "… Pop-Up Card". */
export const patternDisplay = (pattern: string): string =>
  pattern.replaceAll('{name}', '…').replaceAll('{n}', '#').replaceAll('{recipient}', '…');

/** `_literal_words`: the fixed words of a pattern, "{n}" shown as "#". */
export const literalWords = (pattern: string): string[] =>
  pySplitWs(pattern.replace(TOKENS_G, (m) => (m === '{n}' ? '#' : ' ')));

/** Python source of `_word_rx(word)` (naming.py:107): the fixed word with "#" = any number. */
export const wordRxSource = (word: string): string => `^${pyReEscape(word).replaceAll('\\#', '\\d+').replaceAll('#', '\\d+')}$`;
export const wordRx = (word: string, pyFlags = 0): RegExp => pyRegex(wordRxSource(word), pyFlags);

/** `_fill_numbers(word, like)`: replace each "#" by the next number found in `like`. */
export function fillNumbers(word: string, like: string): string {
  const nums = pyFindall(pyRegex('\\d+'), like) as string[];
  return pySub(pyRegex('#'), () => nums.shift() ?? '#', word);
}

/** `_fill_aligned`: expected fixed words, '#' replaced by the title's own number when the title word has that shape. */
function fillAligned(lits: readonly string[], got: readonly string[]): string {
  const out: string[] = [];
  for (let i = 0; i < Math.min(lits.length, got.length); i++) {
    const [lw, gw] = [lits[i]!, got[i]!];
    out.push(pyMatch(wordRx(lw, PY_RE.IGNORECASE), gw) ? fillNumbers(lw, gw) : lw);
  }
  out.push(...lits.slice(got.length));
  return out.join(' ');
}

/** `_show_expected`: '#-Pack' → "'3-Pack' (any pack size)"; otherwise the quoted text. */
export const showExpected = (exp: string): string => (exp.includes('#') ? `'${exp.replaceAll('#', '3')}' (any pack size)` : `'${exp}'`);

export const stripSymbols = (s: string): string => s.replaceAll('™', '').replaceAll('®', '');

/** `_edge`: ('end' | 'start', expected fixed text, the title's text in that place). */
export function edge(pattern: string, title: string): [where: 'end' | 'start', expected: string, got: string] {
  const words = pySplitWs(title);
  const lits = literalWords(pattern);
  if (pattern.startsWith('{name}')) {
    // fixed text after the last free part
    const tail = literalWords(pattern.split('{name}').at(-1)!.split('{recipient}')[0]!.split('[')[0]!);
    const got = words.slice(-Math.max(1, tail.length));
    return ['end', fillAligned(tail, got), got.join(' ')];
  }
  const head = literalWords(pattern.split('{name}')[0]!);
  const fixedHead = head.length ? head : lits;
  const got = words.slice(0, Math.max(1, fixedHead.length));
  return ['start', fillAligned(fixedHead, got), got.join(' ')];
}
