// Automatic checks on the PDP description text, no images (Python `audit/checks/content.py`).
// Rules: docs/business-rules/DESCRIPTION_RULES.md, rules/description_rules.yaml.
//   D1 desc_present      – the description has a real product paragraph, not only Size / Quantity lines.
//   D2 desc_cover_inside – single cards show "Cover:" and "Inside:" lines (Vi 2026-11-27: missing = MANUAL).
//   D3 desc_spelling     – possible typos in the description (dictionary + whitelist), MANUAL only.

import { checkResult, MANUAL, PASS, SKIPPED, type CheckResult } from '@/lib/checks/model';
import { D_COVER_INSIDE, D_PRESENT, D_SPELLING, DESC_ITEMS } from '@/lib/domain/check-items';
import type { CheckProduct } from '@/lib/domain/product';
import { hasOdoo, isSkipConfiguration } from '@/lib/matching/skip-list';
import { currentSkipConfigurations } from '@/lib/rules/skip-configurations';
import { casefold } from '@/lib/py-compat/casefold';
import { pyFindall, pyMatch, pySearch, pySub } from '@/lib/py-compat/regex-match';
import { pyIntParse } from '@/lib/py-compat/py-float';
import { pyIsAscii, pyIsLower, pyIsUpper, pyLen, pySplitWs, pyStrip } from '@/lib/py-compat/str-methods';
import { PY_RE, pyRegex } from '@/lib/py-compat/unicode-regex';
import type { DescriptionRules } from '@/lib/rules/schemas-description';
import { CONTRACTION_RX, normQuotes } from './naming/name-text';
import { pyStr } from '@/lib/py-compat/py-repr';
import type { SpellChecker } from './spelling/py-spellchecker';

const I = PY_RE.IGNORECASE;
const LABEL_RX = pyRegex('^\\s*(cover|inside|front)\\s*:', I);
const SPEC_HEAD_RX = pyRegex('^\\s*(size|quantity|dimensions)\\s*:', I);
const DESC_HEAD_RX = pyRegex('^\\s*description\\s*:\\s*', I);
const TOKEN_RX = pyRegex("[^\\W\\d_]+(?:['-][^\\W\\d_]+)*"); // letters incl. accents; keeps apostrophes and hyphens
const URL_RX = pyRegex('(https?://|www\\.)\\S+', I);
const STRETCHED_RX = pyRegex('(.)\\1\\1', I); // "SOOOOO", "AAAAAA": deliberate
const FRONT_RX = pyRegex('^\\s*front\\s*:\\s*(.*)$', I | PY_RE.MULTILINE);
const NT_RX = pyRegex("n't$", I);

/** The first line that reads like a product description: not Cover/Inside, not in the Size / Quantity sections. */
export function productParagraph(text: string | null | undefined, minWords: number): string | null {
  let inSpec = false;
  for (let line of (text || '').split('\n')) {
    if (pyMatch(DESC_HEAD_RX, line)) {
      inSpec = false; // a "Description:" line ends the spec sections
      line = pySub(DESC_HEAD_RX, '', line);
    } else if (pyMatch(SPEC_HEAD_RX, line)) {
      inSpec = true;
      continue;
    }
    if (inSpec || pyMatch(LABEL_RX, line)) continue;
    if (pySplitWs(line).length >= minWords) return pyStrip(line);
  }
  return null;
}

/** The "Front:" line of a Loooooong Card description (text printed on the card). */
export function frontText(text: string | null | undefined): string | null {
  const m = pySearch(FRONT_RX, text || '');
  return m ? pyStrip(m.groups[0] ?? '') || null : null;
}

const descSkuNumber = (sku: string | null | undefined): number | null => {
  const m = pySearch(pyRegex('\\d+'), sku || '');
  return m ? pyIntParse(m.text) : null;
};

export function isSingleCard(configuration: string | null | undefined, cfg: DescriptionRules): boolean {
  if (!configuration) return false;
  if ((cfg.cover_inside_extra ?? []).includes(configuration)) return true;
  if ((cfg.cover_inside_exempt ?? []).includes(configuration)) return false;
  const low = casefold(configuration);
  return low.endsWith('card') && !['sentiment', 'pack', 'bundle'].some((w) => low.includes(w));
}

const COVER_RULE = "Single cards show 'Cover:' and 'Inside:' lines in the description (missing = MANUAL, Vi 2026-11-27)";
const SPELL_RULE = 'English dictionary + whitelist; capitalised names are not checked';

export class DescriptionChecker {
  private readonly cfg: DescriptionRules;
  private readonly minWords: number;
  private readonly whitelist: ReadonlySet<string>;
  private readonly licenseWords: ReadonlySet<string>;

  constructor(
    cfg?: DescriptionRules | null,
    readonly spell: SpellChecker | null = null,
    whitelist: Iterable<string> = [],
    licenseWords: Iterable<string> = [],
    /** The configurations not audited (default: the rules the app runs on now). */
    readonly skip: ReadonlySet<string> = currentSkipConfigurations(),
  ) {
    this.cfg = cfg ?? {};
    this.minWords = Math.trunc(this.cfg.min_paragraph_words ?? 12);
    this.whitelist = new Set([...[...whitelist].map(casefold), ...(this.cfg.spell_whitelist ?? []).map(casefold)]);
    this.licenseWords = new Set(licenseWords);
  }

  check(p: CheckProduct): CheckResult[] {
    const odoo = hasOdoo(p.odoo) ? p.odoo : null;
    const cfgName = odoo?.product_configuration ?? null;
    if (odoo && isSkipConfiguration(cfgName, this.skip)) {
      return DESC_ITEMS.map((k) => checkResult(k, SKIPPED, `Skipped – configuration '${cfgName}' is not audited`));
    }
    const text = p.description_text || '';
    return [this.present(text), this.coverInside(p, cfgName), this.spelling(text)];
  }

  /** D1. */
  present(text: string): CheckResult {
    const rule = `A product description paragraph (≥ ${this.minWords} words) besides Size / Quantity / Cover / Inside`;
    if (productParagraph(text, this.minWords)) return checkResult(D_PRESENT, PASS, '', { rule_text: rule });
    const reason = !pyStrip(text) ? 'No description text at all'
      : 'No product description paragraph – only short lines (size, quantity, list of items, Cover/Inside)';
    return checkResult(D_PRESENT, MANUAL, reason, { rule_text: rule });
  }

  /** D2. */
  coverInside(p: CheckProduct, cfgName: string | null): CheckResult {
    if (!hasOdoo(p.odoo)) return checkResult(D_COVER_INSIDE, SKIPPED, 'Not in Odoo export – configuration unknown', { rule_text: COVER_RULE });
    if (cfgName !== null && (this.cfg.front_required ?? []).includes(cfgName)) {
      const front = frontText(p.description_text);
      const site = `Front: ${front || '–'}`;
      const ruleF = `${cfgName}: a 'Front:' line with the text on the card (missing = MANUAL, Vi 2026-11-27)`;
      if (!front) return checkResult(D_COVER_INSIDE, MANUAL, "No 'Front:' line in the description", { site_value: site, rule_text: ruleF });
      return checkResult(D_COVER_INSIDE, PASS, '', { site_value: site, rule_text: ruleF });
    }
    if (cfgName !== null && (this.cfg.cover_inside_exempt ?? []).includes(cfgName)) {
      return checkResult(D_COVER_INSIDE, SKIPPED, `${cfgName}: Cover/Inside lines not used for this product line`, { rule_text: COVER_RULE });
    }
    if (!isSingleCard(cfgName, this.cfg)) return checkResult(D_COVER_INSIDE, SKIPPED, `Not a single card (${pyStr(cfgName)})`, { rule_text: COVER_RULE });
    const n = descSkuNumber(p.sku);
    const oldMax = this.cfg.old_sku_max;
    if (cfgName !== null && (this.cfg.cover_inside_old_exempt ?? []).includes(cfgName) && n !== null && oldMax !== undefined && n <= Math.trunc(oldMax)) {
      return checkResult(D_COVER_INSIDE, SKIPPED, `Older card (SKU number ≤ ${oldMax}): cover described in prose`, { rule_text: COVER_RULE });
    }
    const missing = ([['Cover', p.cover_text], ['Inside', p.inside_text]] as const).filter(([, v]) => !pyStrip(v || '')).map(([k]) => k);
    const site = `Cover: ${p.cover_text || '–'} · Inside: ${p.inside_text || '–'}`;
    if (missing.length) {
      const what = missing.map((m) => `'${m}:'`).join(' and no ');
      return checkResult(D_COVER_INSIDE, MANUAL, `No ${what} line in the description`, { site_value: site, rule_text: COVER_RULE });
    }
    return checkResult(D_COVER_INSIDE, PASS, '', { site_value: site, rule_text: COVER_RULE });
  }

  /** D3: lower-case words (and long all-caps words) the dictionary does not know; capitalised words are names. */
  spelling(text: string): CheckResult {
    if (this.spell === null) return checkResult(D_SPELLING, SKIPPED, 'Spell checker not available', { rule_text: SPELL_RULE });
    const unknown = new Set<string>();
    for (const tok of pyFindall(TOKEN_RX, pySub(URL_RX, ' ', normQuotes(text))) as string[]) {
      if (tok.includes('-')) continue; // hyphenated words are mostly wordplay or compounds ("Purr-fect", "sci-fi")
      const w = pySub(CONTRACTION_RX, '', pySub(NT_RX, '', tok));
      const f = casefold(w);
      if (pyLen(w) < 3 || w.includes("'") || pySearch(STRETCHED_RX, w) || !pyIsAscii(w) || this.whitelist.has(f) || this.licenseWords.has(f)) continue;
      if (!(pyIsLower(w) || (pyIsUpper(w) && pyLen(w) >= 4))) continue;
      if (this.spell.unknown([f]).size) unknown.add(tok);
    }
    if (!unknown.size) return checkResult(D_SPELLING, PASS, '', { rule_text: SPELL_RULE });
    const words = [...unknown];
    const more = words.length > 8 ? ` (+${words.length - 8} more)` : '';
    return checkResult(D_SPELLING, MANUAL, `Possible typo: ${words.slice(0, 8).map((w) => `'${w}'`).join(', ')}${more}`,
      { rule_text: SPELL_RULE, detail: { words } });
  }
}
