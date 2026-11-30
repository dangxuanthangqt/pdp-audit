// The two special price methods (Python `PriceChecker._wreath`, `_occasion`, `_nesting`).

import { checkResult, FAIL, MANUAL, money, PASS, samePrice } from '@/lib/checks/model';
import { PRICE } from '@/lib/domain/check-items';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { CheckProduct } from '@/lib/domain/product';
import { normQuotesPrice } from '@/lib/py-compat/quotes';
import { pySearch } from '@/lib/py-compat/regex-match';
import { pySorted } from '@/lib/py-compat/sorting';
import { pyLen } from '@/lib/py-compat/str-methods';
import { PY_RE, pyReEscape, pyRegex } from '@/lib/py-compat/unicode-regex';
import type { ConfigurationRule } from '@/lib/rules/schemas-price';
import { pyStr } from '@/lib/py-compat/py-repr';
import { fixed } from './fixed-outcome';
import type { MainPrice, PriceCore } from './price-core';
import { isNoOccasion, skuNumber, siteValue } from './price-text';

/** `_wreath`: wreath age from the CP SKU number (settings.wreath_new_min), then the fixed price of that age. */
export function wreath(c: PriceCore, prod: CheckProduct, odoo: OdooProduct, cfg: string, rule: ConfigurationRule, licensed: boolean, basis: string[]): MainPrice {
  const sku = odoo.sku || '';
  const cp = sku.toUpperCase().startsWith('CP') ? sku
    : ((odoo.components ?? []).map((x) => x.sku).find((s) => s.toUpperCase().startsWith('CP')) ?? null);
  const n = cp ? skuNumber(cp) : null;
  if (n === null) {
    return [checkResult(PRICE, MANUAL, 'Wreath age unknown: no CP SKU number', { site_value: siteValue(prod), basis }), null, 'fixed'];
  }
  const age = n >= c.wreathNewMin ? 'new' : 'old';
  const why = `Wreath age: ${cp} ${age === 'new' ? '≥' : '<'} ${c.wreathNewMin} → ${age}`;
  basis.push(why);
  return fixed(c, prod, odoo, cfg, `${age} wreath`, rule.variants?.[age], licensed, basis, [age, why]);
}

/** The regex `_occasion` builds per occasion name (price.py:458): the whole name, case-insensitive. */
export const occasionPattern = (o: string): string => `\\b${pyReEscape(o)}\\b`;

/**
 * `_occasion`: the Odoo occasion, else the longest known occasion name written in the title. Python sorts a set by
 * length, so equal lengths come in hash order; here they come in name order (deterministic).
 */
export function occasionOf(c: PriceCore, prod: CheckProduct, odoo: OdooProduct): string | null {
  const occ: unknown = odoo.occasion;
  if (!isNoOccasion(occ)) return normQuotesPrice(pyStr(occ));
  const title = normQuotesPrice(prod.title);
  for (const o of pySorted(pySorted(c.occasionNames), { key: pyLen, reverse: true })) {
    if (pySearch(pyRegex(occasionPattern(o), PY_RE.IGNORECASE), title)) return o;
  }
  return null;
}

/** `_nesting`: license = one price; non-license = one of the allowed prices, the higher one when there is an occasion. */
export function nesting(c: PriceCore, prod: CheckProduct, odoo: OdooProduct, cfg: string, rule: ConfigurationRule, licensed: boolean, basis: string[]): MainPrice {
  const allowed = rule.allowed!;
  const price = prod.price!;
  const sv = siteValue(prod);
  if (licensed) {
    const exp = allowed.license;
    const rt = `${cfg} · license = ${money(exp)}`;
    if (samePrice(price, exp)) return [checkResult(PRICE, PASS, '', { site_value: sv, rule_text: rt, basis }), exp, 'nesting'];
    const reason = `Expected ${money(exp)} (${rt}), site shows ${money(price)}`;
    return [checkResult(PRICE, FAIL, reason, { site_value: sv, rule_text: rt, basis }), exp, 'nesting'];
  }
  const prices = [...allowed.non_license];
  const listed = prices.map((p) => money(p)).join(' or ');
  const rt = `${cfg} · non-license = ${listed}`;
  const occ = occasionOf(c, prod, odoo);
  basis.push(`Occasion: ${occ || 'none'} (Odoo occasion / title)`);
  if (!prices.some((p) => samePrice(price, p))) {
    const reason = `Expected ${listed} (${rt}), site shows ${money(price)}`;
    return [checkResult(PRICE, FAIL, reason, { site_value: sv, rule_text: rt, basis }), new Set(prices), 'nesting'];
  }
  const [lo, hi] = [Math.min(...prices), Math.max(...prices)]; // Vi's rule: occasion → higher price, no occasion → lower price
  let note = '';
  if (occ && samePrice(price, lo)) note = `Has occasion '${occ}' but priced ${money(lo)} – rule says ${money(hi)}`;
  else if (!occ && samePrice(price, hi)) note = `No occasion but priced ${money(hi)} – rule says ${money(lo)}`;
  return [checkResult(PRICE, PASS, note, { site_value: sv, rule_text: rt, basis, detail: { note: Boolean(note) } }), new Set(prices), 'nesting'];
}
