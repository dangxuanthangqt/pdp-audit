// N1 failure reason (Python `naming.explain_pattern`): a direct explanation of why a title does not match its
// configuration's pattern(s). Tried in order: capitalization only, "#-Pack" hyphen only, ™/® only, else the fixed part.

import { SequenceMatcher } from '@/lib/py-compat/difflib';
import { pyMatch, pySearch, pySub } from '@/lib/py-compat/regex-match';
import { comparePyStr } from '@/lib/py-compat/sorting';
import { pySplitWs, pyStrip } from '@/lib/py-compat/str-methods';
import { PY_RE, pyRegex } from '@/lib/py-compat/unicode-regex';
import { isSymbol } from './name-text';
import {
  compilePattern, compilePatternSource, edge, fillNumbers, literalWords, patternDisplay, showExpected, stripSymbols, wordRx,
} from './pattern';

const PACK_NO_HYPHEN = pyRegex('\\b(\\d+) Pack\\b');

function capitalizationFixes(title: string, pattern: string): string[] {
  const fixes: string[] = [];
  for (const w of pySplitWs(title)) {
    for (const lw of literalWords(pattern)) {
      if (pyMatch(wordRx(lw, PY_RE.IGNORECASE), w) && !pyMatch(wordRx(lw), w)) {
        fixes.push(`'${pyStrip(w, '():,')}' should be '${pyStrip(fillNumbers(lw, w), '():,')}'`);
        break;
      }
    }
  }
  return [...new Set(fixes)]; // dict.fromkeys: first occurrence order
}

export function explainPattern(title: string, patterns: readonly string[], cfg: string): string {
  if (!patterns.length) return `No title pattern on file for ${cfg}`;
  // 1. only the capitalization is wrong
  for (const p of patterns) {
    const source = compilePatternSource(p);
    if (source && pyMatch(pyRegex(source, PY_RE.IGNORECASE), title)) {
      const fixes = capitalizationFixes(title, p);
      if (fixes.length) return `Wrong capitalization: ${fixes.join('; ')}`;
    }
  }
  // 2. only "#-Pack" is missing its hyphen
  const hyph = pySub(PACK_NO_HYPHEN, '\\1-Pack', title);
  if (hyph !== title && patterns.some((p) => pyMatch(compilePattern(p), hyph))) {
    const bad = pySearch(PACK_NO_HYPHEN, title)!.text;
    return `Missing hyphen: write '${bad.replaceAll(' ', '-')}', not '${bad}'`;
  }
  // 3. only the ™/® symbols are wrong (missing, extra or in the wrong place)
  for (const p of patterns) {
    if (pyMatch(compilePattern(stripSymbols(p)), stripSymbols(title))) {
      const [where, exp, got] = edge(p, title);
      const found = [...new Set([...(exp + got)].filter(isSymbol))].sort(comparePyStr);
      const sym = found.length ? found : ['™/®'];
      return `${sym.join('/')} in the wrong place or missing: the title should ${where} with ${showExpected(exp)}, but it ${where}s with '${got}'`;
    }
  }
  // 4. the fixed part is different: say what it should be
  let best = patterns[0]!;
  let bestRatio = -1;
  for (const p of patterns) {
    const ratio = new SequenceMatcher(literalWords(p).join(' '), title).ratio();
    if (ratio > bestRatio) [best, bestRatio] = [p, ratio]; // max() keeps the first of equal ratios
  }
  const [where, exp, got] = edge(best, title);
  const others = patterns.filter((p) => p !== best);
  let msg = `${cfg} titles should ${where} with ${showExpected(exp)}, but this one ${where}s with '${got}'`;
  if (others.length) msg += `. Other accepted forms: ${others.map((p) => `'${patternDisplay(p).replaceAll('#', '3')}'`).join(', ')}`;
  return msg;
}
