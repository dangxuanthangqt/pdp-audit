// N7 license names (Python `naming.license_regex`, `license_form`, `NameChecker.license`, `_clean_brand`,
// `license_brand_map`). Vi 2026-11-13: the Odoo license name is fixed, titles vary a little; only a wrong brand or
// character is an error.

import { checkResult, FAIL, MANUAL, PASS, SKIPPED, type CheckResult } from '@/lib/checks/model';
import { N_LICENSE } from '@/lib/domain/check-items';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import { casefold } from '@/lib/py-compat/casefold';
import { PyCounter } from '@/lib/py-compat/most-common';
import { pySearch } from '@/lib/py-compat/regex-match';
import { comparePyStr } from '@/lib/py-compat/sorting';
import { pySplitWs, pyStrip } from '@/lib/py-compat/str-methods';
import { PY_RE, pyReEscape, pyRegex } from '@/lib/py-compat/unicode-regex';
import { isNotSetValue, licenseName } from '@/lib/sources/odoo-fields';
import { pyStr } from '@/lib/py-compat/py-repr';
import { normQuotes } from './name-text';

function licenseWordPattern(w: string): string {
  const f = casefold(w);
  if (f === 'and' || f === '&') return '(?:[Aa]nd|&)'; // "Mickey & Friends" = "Mickey and Friends"
  return [...w].map((ch) => (ch === "'" ? "['’]" : ch === ',' || ch === '.' ? `${pyReEscape(ch)}?` : pyReEscape(ch))).join('');
}

/** Python source of `license_regex(lic, ignore_case, hyphen_boundary)` (the dynamic regex of naming.py:224). */
export function licenseRegexSource(lic: string, hyphenBoundary = false): string {
  const parts = pySplitWs(normQuotes(lic)).map(licenseWordPattern);
  const b = hyphenBoundary ? '[\\w-]' : '[\\w]';
  return `(?<!${b})(${parts.join('\\s+')})(?!${b})(\\s*[™®]+)?`;
}

/** `license_regex`: finds a license name in a title, tolerant of quote style and spacing; captures the form incl. ™/®. */
export const licenseRegex = (lic: string, ignoreCase = true, hyphenBoundary = false, extraFlags = ''): RegExp =>
  pyRegex(licenseRegexSource(lic, hyphenBoundary), ignoreCase ? PY_RE.IGNORECASE : 0, extraFlags);

/** `license_form(title, lic)`: how the title writes the license name, or null. Quote style is not a difference. */
export function licenseForm(title: string, lic: string): string | null {
  const m = pySearch(licenseRegex(lic), title);
  return m ? normQuotes(m.text) : null;
}

/** `_clean_brand`. */
export function cleanBrand(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = pyStrip(pyStr(v));
  return isNotSetValue(s) ? null : s;
}

/**
 * License name → brand: the most common Odoo lp_licensed_brand_id among products of that license. A tie goes to the
 * brand counted FIRST (Python `Counter.most_common`), so the result depends on the order of `odooProducts`: pass them
 * in Odoo file order (a Map from `parseOdooRows`, or `ORDER BY rowid` when reading the Python database).
 */
export function licenseBrandMap(odooProducts: Iterable<OdooProduct>): Record<string, string> {
  const votes = new Map<string, PyCounter<string>>();
  for (const o of odooProducts) {
    const lic = licenseName(o);
    const b = cleanBrand(o.license_brand);
    if (!lic || !b) continue;
    let c = votes.get(lic);
    if (!c) votes.set(lic, (c = new PyCounter<string>()));
    c.add(b);
  }
  return Object.fromEntries([...votes].map(([lic, c]) => [lic, c.mostCommon(1)[0]![0]]));
}

/** Group 1 span of the first match in code points (Python `m.start(1)`, `m.end(1)`); `rx` has the `d` flag. */
function group1Span(rx: RegExp, title: string): [number, number] | null {
  const span = rx.exec(title)?.indices?.[1];
  if (!span) return null;
  const toCp = (i: number): number => [...title.slice(0, i)].length;
  return [toCp(span[0]), toCp(span[1])];
}

export interface LicenseRules {
  brands: Readonly<Record<string, string>>;
  /**
   * Other license names: `licenseRegex(n, false, true, 'd')`, case-sensitive and never inside a hyphenated word
   * (Vi 2026-11-13: "Pop-Up" must not match "Up"); the `d` flag gives the group spans.
   */
  otherRx: ReadonlyMap<string, RegExp>;
}

export function licenseCheck(rules: LicenseRules, title: string, odoo: OdooProduct): CheckResult {
  const lic = licenseName(odoo);
  if (!lic) return checkResult(N_LICENSE, SKIPPED, 'Not licensed', { site_value: title });
  const brand = (Object.hasOwn(rules.brands, lic) && rules.brands[lic]) || cleanBrand(odoo.license_brand);
  const rt = `Odoo license ${lic}${brand ? ` (${brand})` : ''}; title must not name another brand/character`;
  const mine = licenseForm(title, lic);
  if (mine) return checkResult(N_LICENSE, PASS, '', { site_value: title, rule_text: rt, basis: [`Title has '${mine}'`] });
  let hits: [string, number, number][] = [];
  for (const [n, rx] of rules.otherRx) {
    const span = casefold(n) !== casefold(lic) ? group1Span(rx, title) : null;
    if (span) hits.push([n, ...span]);
  }
  // drop a name found inside a longer one ("Friends" inside "Mickey and Friends")
  hits = hits.filter((h) => !hits.some((o) => o !== h && o[1] <= h[1] && h[2] <= o[2] && o[2] - o[1] > h[2] - h[1]));
  // Python walks a set here, so its order is hash order (differs from run to run). Title order, then name, is the
  // deterministic choice: the first name written in the title is the one a FAIL message quotes.
  hits.sort((a, b) => a[1] - b[1] || comparePyStr(a[0], b[0]));
  const brandOf = (n: string): string | null => (Object.hasOwn(rules.brands, n) ? rules.brands[n]! : null);
  const others = hits.map(([n]) => [n, brandOf(n)] as const);
  if (!others.length) {
    return checkResult(N_LICENSE, PASS, `License name '${lic}' not written as in Odoo – title wording varies, accepted`, { site_value: title, rule_text: rt });
  }
  const detail = { other: others.map(([n]) => n) };
  const otherBrand = others.filter(([, b]) => brand && b && b !== brand);
  const unknown = others.filter(([, b]) => !(brand && b));
  if (otherBrand.length) {
    const [n, b] = otherBrand[0]!;
    return checkResult(N_LICENSE, FAIL, `Title names '${n}' (${b}), but the Odoo license is '${lic}' (${brand})`, { site_value: title, rule_text: rt, detail });
  }
  if (unknown.length) {
    const names = unknown.map(([n]) => `'${n}'`).join(', ');
    return checkResult(N_LICENSE, MANUAL, `Title names ${names}, Odoo license is '${lic}' – brand unknown, check the character`,
      { site_value: title, rule_text: rt, detail });
  }
  const names = others.map(([n]) => `'${n}'`).join(', ');
  return checkResult(N_LICENSE, PASS, `Title uses ${names} – same brand (${brand}), accepted as a variation`, { site_value: title, rule_text: rt });
}
