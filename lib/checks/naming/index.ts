// Name (front-end title) checks N1–N9 (Python `audit/checks/naming.py`). Rules: docs/business-rules/NAMING_RULES.md,
// the naming rules and the recipient list (shared units `naming`, `recipients`). Catalog-wide checks (N7 other license names, N8 duplicates)
// need the NameIndex and the license names of the whole catalog (lib/checks/context.ts builds them).

import { checkResult, FAIL, MANUAL, NO_REFERENCE, PASS, SKIPPED, type CheckResult } from '@/lib/checks/model';
import { N_LICENSE, N_ODOO, N_PATTERN, N_RECIPIENT, NAME_ITEMS } from '@/lib/domain/check-items';
import type { CheckProduct } from '@/lib/domain/product';
import { casefold } from '@/lib/py-compat/casefold';
import { pyFindall, pyMatch } from '@/lib/py-compat/regex-match';
import { pyStrip } from '@/lib/py-compat/str-methods';
import { pyRegex } from '@/lib/py-compat/unicode-regex';
import type { NamingRules, RecipientAliases } from '@/lib/rules/rule-sets';
import { configurationOf, isAuditSkipped } from '@/lib/matching/skip-list';
import { currentSkipConfigurations } from '@/lib/rules/skip-configurations';
import { isNotSetValue } from '@/lib/sources/odoo-fields';
import { pyStr } from '@/lib/py-compat/py-repr';
import type { SpellChecker } from '../spelling/py-spellchecker';
import { charDiff, duplicate, NameIndex, odooName, type CharDiffOp } from './duplicate-odoo-name';
import { licenseCheck, licenseRegex } from './license';
import { normQuotes } from './name-text';
import { compilePattern, patternDisplay } from './pattern';
import { explainPattern } from './pattern-explain';
import { recipient, spelling, type RecipientRules } from './spelling-recipient';
import { formatting, packHyphen, trademark } from './trademark-format';

export { charDiff, compilePattern, NameIndex, type CharDiffOp };

export interface NameCheckerOptions {
  index?: NameIndex | null;
  licenseNames?: Iterable<string | null | undefined>;
  spell?: SpellChecker | null;
  /** license name → brand (license_brand_map). */
  licenseBrands?: Readonly<Record<string, string>>;
  /** The configurations not audited (default: the rules the app runs on now). */
  skipConfigurations?: ReadonlySet<string>;
}

const isLicenseName = (n: string | null | undefined): n is string => !!n && !isNotSetValue(n);

export class NameChecker {
  private readonly configs: NamingRules['configurations'];
  private readonly trademarks: Readonly<Record<string, string>>;
  private readonly spellWords: { whitelist: ReadonlySet<string>; licenseWords: ReadonlySet<string> };
  private readonly caseWhitelist: ReadonlySet<string>;
  private readonly recipientRules: RecipientRules;
  private readonly compiled = new Map<string, [pattern: string, rx: RegExp][]>();
  private readonly licenseRules: { brands: Readonly<Record<string, string>>; otherRx: Map<string, RegExp> };
  readonly index: NameIndex | null;
  readonly spell: SpellChecker | null;
  readonly skip: ReadonlySet<string>;

  constructor(rules: NamingRules, aliases: RecipientAliases, opts: NameCheckerOptions = {}) {
    this.configs = rules.configurations ?? {};
    this.trademarks = rules.trademarks ?? {};
    const names = [...(opts.licenseNames ?? [])].filter(isLicenseName);
    const licenseWords = new Set(names.flatMap((n) => (pyFindall(pyRegex('[A-Za-z]+'), normQuotes(n)) as string[]).map(casefold)));
    this.spellWords = { whitelist: new Set((rules.spellcheck_whitelist ?? []).map(casefold)), licenseWords };
    this.caseWhitelist = new Set(rules.capitalization_whitelist ?? []);
    const aliasMap = new Map<string, ReadonlySet<string>>();
    for (const [k, v] of Object.entries(aliases.recipients ?? {})) aliasMap.set(casefold(k), new Set((v ?? []).map(casefold)));
    this.recipientRules = { aliases: aliasMap, languagePrefixes: [...(aliases.language_prefixes ?? [])] };
    for (const [cfg, r] of Object.entries(this.configs)) this.compiled.set(cfg, (r.patterns ?? []).map((p) => [p, compilePattern(p)]));
    this.index = opts.index ?? null;
    this.spell = opts.spell ?? null;
    this.skip = opts.skipConfigurations ?? currentSkipConfigurations();
    // Other license names spotted in the title of a licensed product. Vi 2026-11-13: every license name is checked,
    // including ordinary words ("Up", "Elf", "Wicked"). To keep "Pop-Up" from matching "Up": case-sensitive and
    // never part of a hyphenated word.
    const otherRx = new Map<string, RegExp>();
    for (const n of names) otherRx.set(n, licenseRegex(n, false, true, 'd'));
    this.licenseRules = { brands: { ...(opts.licenseBrands ?? {}) }, otherRx };
  }

  /** The nine name items of one product. */
  check(prod: CheckProduct): CheckResult[] {
    const odoo = prod.odoo;
    const cfg = configurationOf(odoo);
    const title = prod.title || '';
    if (isAuditSkipped(odoo, this.skip)) return NAME_ITEMS.map((i) => checkResult(i, SKIPPED, `Not audited: ${pyStr(cfg)}`, { site_value: title }));
    const out = new Map<string, CheckResult>();
    if (odoo === null || odoo === undefined) {
      out.set(N_PATTERN, checkResult(N_PATTERN, MANUAL, 'Not in Odoo export – configuration unknown', { site_value: title }));
      for (const i of [N_RECIPIENT, N_LICENSE, N_ODOO]) out.set(i, checkResult(i, SKIPPED, 'Not in Odoo export', { site_value: title }));
    } else {
      out.set(N_PATTERN, this.pattern(title, cfg));
      out.set(N_RECIPIENT, recipient(this.recipientRules, title, odoo, cfg));
      out.set(N_LICENSE, licenseCheck(this.licenseRules, title, odoo));
      out.set(N_ODOO, odooName(title, odoo));
    }
    for (const r of [packHyphen(title), trademark(this.trademarks, title), formatting(this.caseWhitelist, title),
      spelling(this.spell, this.spellWords, title), duplicate(this.index, prod)]) out.set(r.check_item, r);
    return NAME_ITEMS.map((i) => out.get(i)!);
  }

  /** N1: the title matches one of the configuration's patterns. */
  pattern(title: string, cfg: string | null): CheckResult {
    const rule = cfg !== null && Object.hasOwn(this.configs, cfg) ? this.configs[cfg] : undefined;
    if (rule === undefined) {
      return checkResult(N_PATTERN, NO_REFERENCE, `No naming rule for configuration '${pyStr(cfg)}' – please provide`, { site_value: title });
    }
    if (rule.rule === 'skip') return checkResult(N_PATTERN, SKIPPED, `Not audited: ${cfg}`, { site_value: title });
    if (rule.rule === 'pass_all') return checkResult(N_PATTERN, PASS, '', { site_value: title, rule_text: `${cfg}: any title` });
    const pats = this.compiled.get(cfg!) ?? [];
    const t = pyStrip(title);
    const rt = pats.map(([p]) => `"${patternDisplay(p)}"`).join(' or ');
    if (pats.some(([, rx]) => pyMatch(rx, t))) return checkResult(N_PATTERN, PASS, '', { site_value: title, rule_text: rt });
    return checkResult(N_PATTERN, FAIL, explainPattern(t, pats.map(([p]) => p), cfg!),
      { site_value: title, rule_text: rt, basis: [`Configuration: ${cfg} (Odoo)`] });
  }
}

