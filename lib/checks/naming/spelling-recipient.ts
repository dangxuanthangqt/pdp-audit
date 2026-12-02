// N5 spelling and N6 recipient (Python `NameChecker.spelling`, `title_recipient`, `recipient`).

import { checkResult, FAIL, MANUAL, PASS, SKIPPED, type CheckResult } from '@/lib/checks/model';
import { N_RECIPIENT, N_SPELLING } from '@/lib/domain/check-items';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import { casefold } from '@/lib/py-compat/casefold';
import { pyFindall, pySearch, pySub } from '@/lib/py-compat/regex-match';
import { pySorted } from '@/lib/py-compat/sorting';
import { pyIsUpper, pyLen, pyStrip } from '@/lib/py-compat/str-methods';
import { pyRegex } from '@/lib/py-compat/unicode-regex';
import type { SpellChecker } from '../spelling/py-spellchecker';
import { CONTRACTION_RX, GENERIC_RECIPIENTS, normQuotes, normSpace, stripQuoted, WORD_RX } from './name-text';

export interface SpellingWords {
  /** naming_rules.yaml spellcheck_whitelist, casefolded. */
  whitelist: ReadonlySet<string>;
  /** Words of the license names, casefolded. */
  licenseWords: ReadonlySet<string>;
}

const SPELL_RULE = 'English dictionary + whitelist';
const CENSORED = pyRegex('\\S*\\*\\S*'); // censored words like "Sh*t"

export function spelling(spell: SpellChecker | null, words: SpellingWords, title: string): CheckResult {
  if (spell === null) return checkResult(N_SPELLING, SKIPPED, 'Spell checker not available', { site_value: title });
  const unknown = new Set<string>();
  const text = pySub(CENSORED, ' ', normQuotes(stripQuoted(title)));
  for (const tok of pyFindall(WORD_RX, text) as string[]) {
    if (words.whitelist.has(casefold(tok))) continue; // whole token, e.g. "Pop-Up", "Purr-fect"
    for (const part of tok.split('-')) {
      const w = pyStrip(pySub(CONTRACTION_RX, '', part), "'");
      const f = casefold(w);
      if (!w || pyIsUpper(w) || words.whitelist.has(f) || words.licenseWords.has(f) || pyLen(w) === 1) continue;
      if (spell.unknown([f]).size) {
        unknown.add(tok);
        break;
      }
    }
  }
  // Python sorts a set by casefold only: words that differ in case alone ("Foo", "FOO") come in hash order. Raw text breaks the tie.
  const sorted = pySorted(unknown, { key: (w) => [casefold(w), w] });
  if (sorted.length) {
    return checkResult(N_SPELLING, MANUAL, `Possible typo: ${sorted.map((w) => `'${w}'`).join(', ')}`,
      { site_value: title, rule_text: SPELL_RULE, detail: { words: sorted } });
  }
  return checkResult(N_SPELLING, PASS, '', { site_value: title, rule_text: SPELL_RULE });
}

/** `title_recipient`: the text after "Sentiment Set for", or null. */
export function titleRecipient(title: string): string | null {
  const m = pySearch(pyRegex('\\bSentiment Set for (.+)$'), pyStrip(title));
  return m ? normSpace(m.groups[0]) : null;
}

export interface RecipientRules {
  /** Odoo recipient (casefolded) → accepted words (casefolded). */
  aliases: ReadonlyMap<string, ReadonlySet<string>>;
  languagePrefixes: readonly string[];
}

export function recipient(rules: RecipientRules, title: string, odoo: OdooProduct, cfg: string | null): CheckResult {
  if (!cfg || !cfg.includes('& Sentiment Card')) return checkResult(N_RECIPIENT, SKIPPED, 'Not a sentiment set', { site_value: title });
  const said = titleRecipient(title);
  const orec = pyStrip(odoo.recipient || '');
  const rt = `Odoo Recipient = ${orec || 'none'}`;
  if (said === null) return checkResult(N_RECIPIENT, PASS, 'No recipient in the title', { site_value: title, rule_text: rt });
  let word = said;
  const basis: string[] = [];
  for (const pre of rules.languagePrefixes) {
    if (casefold(word).startsWith(`${casefold(pre)} `)) {
      word = [...word].slice(pyLen(pre) + 1).join('');
      basis.push(`Language prefix '${pre}' ignored`);
    }
  }
  const extra = { site_value: title, rule_text: rt, basis };
  if (GENERIC_RECIPIENTS.has(casefold(orec))) {
    return checkResult(N_RECIPIENT, MANUAL, `Title says 'for ${said}', Odoo Recipient is generic (${orec || 'empty'})`, extra);
  }
  const allowed = rules.aliases.get(casefold(orec));
  if (allowed === undefined) return checkResult(N_RECIPIENT, MANUAL, `Odoo Recipient '${orec}' is not in the recipient list on the Rules page (Shared settings)`, extra);
  if (allowed.has(casefold(normQuotes(word)))) return checkResult(N_RECIPIENT, PASS, '', extra);
  return checkResult(N_RECIPIENT, FAIL, `Title says 'for ${said}', Odoo Recipient = ${orec}`, extra);
}
