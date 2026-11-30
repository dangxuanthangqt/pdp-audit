// N2 "#-Pack", N3 ™/®, N4 formatting (Python `NameChecker.pack_hyphen`, `trademark`, `formatting`, `_lowercase_words`).

import { checkResult, FAIL, MANUAL, PASS, type CheckResult } from '@/lib/checks/model';
import { N_FORMAT, N_PACK, N_TRADEMARK } from '@/lib/domain/check-items';
import { casefold } from '@/lib/py-compat/casefold';
import { pyFinditer, pyMatch, pySearch } from '@/lib/py-compat/regex-match';
import { pyIsAlpha, pyIsLower, pyIsUpper, pyLstrip, pyRstrip, pySplitWs, pyStrip } from '@/lib/py-compat/str-methods';
import { PY_RE, pyReEscape, pyRegex } from '@/lib/py-compat/unicode-regex';
import { pyStrRepr } from '@/lib/py-compat/py-repr';
import { isSymbol, SMALL_WORDS, stripQuoted } from './name-text';

const cps = (s: string): string[] => [...s];

export function packHyphen(title: string): CheckResult {
  const bad = pyFinditer(pyRegex('\\b(\\d+) Pack\\b', PY_RE.IGNORECASE), title).map((m) => m.text);
  if (bad.length) {
    const reason = bad.map((b) => `Missing hyphen: use '${pySplitWs(b)[0]}-Pack' (found '${b}')`).join('; ');
    return checkResult(N_PACK, FAIL, reason, { site_value: title, rule_text: "Always '#-Pack'" });
  }
  return checkResult(N_PACK, PASS, '', { site_value: title, rule_text: "Always '#-Pack'" });
}

/** `trademark`: brand words keep their symbol; no doubled or spaced symbols. */
export function trademark(trademarks: Readonly<Record<string, string>>, title: string): CheckResult {
  let problems: string[] = [];
  for (const [word, required] of Object.entries(trademarks)) {
    const symbol = cps(required).slice(cps(word).length).join('');
    const symLen = cps(symbol).length;
    for (const m of pyFinditer(pyRegex(`(?<![\\w])${pyReEscape(word)}(?![A-Za-z])`), title)) {
      const after = title.slice(m.index + m.text.length);
      if (after.startsWith(symbol)) {
        if (isSymbol(cps(after).slice(symLen, symLen + 1).join(''))) problems.push(`Doubled symbol after ${word}`);
      } else if (pyMatch(pyRegex('\\s+[™®]'), after)) {
        problems.push(`Space before the symbol after ${word}`);
      } else if (isSymbol(cps(after).slice(0, 1).join(''))) {
        problems.push(`Wrong symbol after ${word}: '${cps(after)[0]}', should be '${symbol}'`);
      } else {
        problems.push(`Missing ${symbol} after ${word}`);
      }
    }
  }
  // anywhere in the title (license names too)
  if (pySearch(pyRegex('[™®]{2,}'), title)) problems.push('Doubled ™/® symbol');
  if (pySearch(pyRegex('\\s[™®]'), title) && !problems.some((p) => p.startsWith('Space before'))) problems.push('Space before ™/®');
  problems = [...new Set(problems)];
  const relevant = Object.entries(trademarks).filter(([word]) => casefold(title).includes(casefold(word))).map(([, req]) => req);
  const rt = relevant.length ? `Required: ${relevant.join(', ')}` : 'Brand words keep their ™/®; no doubled or spaced symbols';
  return checkResult(N_TRADEMARK, problems.length ? FAIL : PASS, problems.join('; '), { site_value: title, rule_text: rt });
}

/** `_lowercase_words`: words that start lower-case (not small words, not whitelisted, not iPhone-like). */
function lowercaseWords(caseWhitelist: ReadonlySet<string>, title: string): string[] {
  const words = pySplitWs(stripQuoted(title));
  const out: string[] = [];
  words.forEach((raw, i) => {
    const w = pyRstrip(pyLstrip(raw, '("\'“‘['), ')"\'”’],.:;!?');
    const [first, ...rest] = cps(w);
    if (!first || !pyIsAlpha(first) || !pyIsLower(first)) return;
    if (caseWhitelist.has(w) || rest.some((ch) => pyIsUpper(ch))) return; // e.g. iPhone
    if (SMALL_WORDS.has(casefold(w)) && i > 0 && !words[i - 1]!.endsWith(':')) return;
    out.push(w);
  });
  return out;
}

const FORMAT_RULE = 'No stray spaces/punctuation; Title Case';
const count = (s: string, sub: string): number => s.split(sub).length - 1;

export function formatting(caseWhitelist: ReadonlySet<string>, title: string): CheckResult {
  const fails: string[] = [];
  if (title !== pyStrip(title)) fails.push('Leading/trailing space');
  if (pyStrip(title).includes('  ')) fails.push('Double space');
  if (pySearch(pyRegex('[\\u00a0\\t\\r\\n]'), title)) fails.push('Non-breaking space, tab or line break');
  if (pySearch(pyRegex('\\s[,.:;!?]'), title)) fails.push('Space before punctuation');
  if (pySearch(pyRegex('\\.\\.|,,|::|;;|,\\.|\\.,'), title) && !title.includes('...') && !title.includes('…')) fails.push('Doubled punctuation');
  for (const [o, c] of [['(', ')'], ['[', ']'], ['“', '”']] as const) if (count(title, o) !== count(title, c)) fails.push(`Unmatched ${o}${c}`);
  if (count(title, '"') % 2) fails.push('Unmatched "');
  if (fails.length) return checkResult(N_FORMAT, FAIL, fails.join('; '), { site_value: title, rule_text: FORMAT_RULE });
  const low = lowercaseWords(caseWhitelist, title);
  if (low.length) {
    return checkResult(N_FORMAT, MANUAL, `Possible capitalization issue: ${low.map(pyStrRepr).join(', ')}`,
      { site_value: title, rule_text: 'Title Case (small words may be lowercase)' });
  }
  return checkResult(N_FORMAT, PASS, '', { site_value: title, rule_text: FORMAT_RULE });
}
