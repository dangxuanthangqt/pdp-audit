// The main `price` check (Python `PriceChecker._main` and `_manual_price_note`): the decision table of
// PRICING_RULES.md in the same order as Python — variants → edge cases → fixed → wreath → nesting → sub-type →
// pack size → advent keyword → peer mode → pack.

import { checkResult, FAIL, MANUAL, NO_REFERENCE, samePrice } from '@/lib/checks/model';
import { PRICE } from '@/lib/domain/check-items';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { CheckProduct } from '@/lib/domain/product';
import { pyReEscape } from '@/lib/py-compat/unicode-regex';
import type { ConfigurationRule } from '@/lib/rules/schemas-price';
import { licenseName } from '@/lib/sources/odoo-fields';
import { pyStr } from '@/lib/py-compat/py-repr';
import { fixed } from './fixed-outcome';
import { modeConfig, pack } from './peer-mode';
import type { MainPrice, PriceCore } from './price-core';
import { licKey, licLabel, own, pyNumber, searchI, siteValue } from './price-text';
import { adventKind, packSize, variantOf } from './variant';
import { nesting, wreath } from './wreath-nesting';

/** A price listed under manual_prices is flagged MANUAL instead of FAIL (possibly legitimate, Vi checks). */
function manualPriceNote(rule: ConfigurationRule, licensed: boolean, price: number): string | null {
  for (const [p, note] of rule.manual_prices?.[licKey(licensed)] ?? []) if (samePrice(price, p)) return note;
  return null;
}

/** Steps after the title checks: the configuration's own pricing method. */
function byMethod(c: PriceCore, prod: CheckProduct, odoo: OdooProduct, cfg: string, rule: ConfigurationRule, licensed: boolean, basis: string[]): MainPrice {
  const sv = siteValue(prod);
  const manual = (problem: string): MainPrice => [checkResult(PRICE, MANUAL, problem, { site_value: sv, basis }), null, 'fixed'];
  if (rule.prices !== undefined) {
    const [res, ref, kind] = fixed(c, prod, odoo, cfg, null, rule.prices, licensed, basis);
    const note = manualPriceNote(rule, licensed, prod.price!);
    if (res.status === FAIL && note) {
      res.status = MANUAL;
      res.reason = note;
    }
    return [res, ref, kind];
  }
  if (rule.method === 'wreath_age') return wreath(c, prod, odoo, cfg, rule, licensed, basis);
  if (rule.method === 'nesting') return nesting(c, prod, odoo, cfg, rule, licensed, basis);
  if (rule.variants !== undefined) {
    const [variant, why, problem] = variantOf(c, prod, odoo, cfg);
    basis.push(why);
    if (problem) return manual(problem);
    return fixed(c, prod, odoo, cfg, variant, own(rule.variants, variant), licensed, basis);
  }
  if (rule.by_pack_size !== undefined) {
    const [size, why, problem] = packSize(prod, odoo, cfg);
    basis.push(why);
    if (problem || size === null) return manual(problem ?? '');
    const table = rule.by_pack_size.get(size);
    if (table === undefined) {
      const detail = { missing: { configuration: cfg, size, license: licLabel(licensed) } };
      return [checkResult(PRICE, NO_REFERENCE, `No price for ${cfg} ${size}-pack yet – please provide`,
        { site_value: sv, rule_text: `${cfg} · ${size}-pack`, basis, detail }), null, 'fixed'];
    }
    const [res, ref, kind] = fixed(c, prod, odoo, cfg, `${size}-pack`, table, licensed, basis);
    return [res, ref, size > 1 ? 'pack' : kind]; // a pack's Odoo MSRP is the sum of single prices
  }
  if (rule.by_variant_keyword !== undefined) {
    const [kw, why, problem] = adventKind(prod);
    basis.push(why);
    if (problem) return manual(problem);
    return fixed(c, prod, odoo, cfg, kw, own(rule.by_variant_keyword, kw), licensed, basis);
  }
  if (rule.method === 'mode') return modeConfig(c, prod, odoo, cfg, rule, licensed, basis);
  if (rule.method === 'pack') return pack(c, prod, odoo, cfg, licensed, basis);
  return [checkResult(PRICE, MANUAL, `No price method for configuration '${cfg}'`, { site_value: sv }), null, 'fixed'];
}

/** `_main`: (result, reference price(s) for the MSRP cross-check, kind). */
export function mainPrice(c: PriceCore, prod: CheckProduct, odoo: OdooProduct, cfg: string | null): MainPrice {
  const sv = siteValue(prod);
  if ((prod.variant_count || 1) > 1) return [checkResult(PRICE, MANUAL, 'Unexpected multiple variants', { site_value: sv }), null, 'fixed'];
  if (prod.price === null || prod.price === undefined) {
    return [checkResult(PRICE, MANUAL, 'No selling price found on the site', { site_value: sv }), null, 'fixed'];
  }
  const rule = own(c.retail, cfg);
  if (rule === undefined || cfg === null) {
    return [checkResult(PRICE, NO_REFERENCE, `New configuration '${pyStr(cfg)}' – price not on file`, { site_value: sv }), null, 'fixed'];
  }
  const lname = licenseName(odoo);
  const licensed = lname !== null;
  const basis = [`License: ${lname || 'none'} (Odoo x_taxonomy_license)`];
  if (rule.single_item) {
    const units = pyNumber(odoo.unit_count);
    if (units !== null && units > 1) {
      const n = Math.trunc(units);
      basis.push(`Size: ${n} (Odoo lp_unit_sku)`);
      const reason = `Edge case: ${cfg} sold as a ${n}-pack (Odoo lp_unit_sku) – the rule price is for one item, check manually`;
      return [checkResult(PRICE, MANUAL, reason, { site_value: sv, basis }), null, 'pack'];
    }
  }
  const title = prod.title || '';
  for (const tv of rule.title_variants ?? []) {
    if (searchI(pyReEscape(tv.keyword), title)) {
      basis.push(`Variant: '${tv.keyword}' in title`);
      return fixed(c, prod, odoo, cfg, tv.name, tv.prices, licensed, basis);
    }
  }
  for (const ec of c.edgeCases) {
    if (searchI(pyReEscape(ec.keyword), title)) {
      basis.push(`Edge case: '${ec.keyword}' in title`);
      return [checkResult(PRICE, ec.status ?? MANUAL, ec.reason, { site_value: sv, basis }), null, 'fixed'];
    }
  }
  return byMethod(c, prod, odoo, cfg, rule, licensed, basis);
}
