// pyspellchecker 0.9.1 `SpellChecker(language="en").unknown(words)` (Python `checks/runner.make_spell_checker`).
// unknown(): keep the words `_check_if_should_check` accepts, lower-case them with `str.lower()` (not casefold),
// return those not in the dictionary. Proven against tests/fixtures/golden/spelling-*.

import { isPyFloatParsable } from '@/lib/py-compat/py-float';
import { pyLen, pyStrLower } from '@/lib/py-compat/str-methods';
import { loadWordList, type WordList } from './word-list';

/** Python `string.punctuation`. */
const PUNCTUATION = new Set('!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~');

export interface SpellChecker {
  unknown(words: Iterable<string>): Set<string>;
}

export class PySpellChecker implements SpellChecker {
  constructor(private readonly list: WordList = loadWordList()) {}

  /** `_check_if_should_check(word)`. */
  shouldCheck(word: string): boolean {
    const n = pyLen(word);
    if (n === 1 && PUNCTUATION.has(word)) return false;
    if (n > this.list.longestWordLength + 3) return false; // allow removal of up to 2 letters
    if (['nan', 'inf', 'infinity'].includes(pyStrLower(word))) return true; // these pass float(), still words
    return !isPyFloatParsable(word); // numbers are not checked
  }

  unknown(words: Iterable<string>): Set<string> {
    const out = new Set<string>();
    for (const w of words) {
      if (!this.shouldCheck(w)) continue;
      const lower = pyStrLower(w);
      if (!this.list.words.has(lower)) out.add(lower);
    }
    return out;
  }
}

/** `make_spell_checker()`: the English checker (the word list ships with the app, so it is always available). */
export const makeSpellChecker = (): SpellChecker => new PySpellChecker();
