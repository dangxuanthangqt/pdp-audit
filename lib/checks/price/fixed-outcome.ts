// A fixed rule price and its outcome (Python `PriceChecker._fixed`, `_by_age`, `_outcome`).

import { checkResult, FAIL, MANUAL, money, NO_REFERENCE, PASS, samePrice, type CheckResult } from '@/lib/checks/model';
import { PRICE } from '@/lib/domain/check-items';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { CheckProduct } from '@/lib/domain/product';
import type { LicensePrices } from '@/lib/rules/schemas-price';
import { skuAge, type MainPrice, type PriceCore, type SkuAge } from './price-core';
import { licKey, licLabel, siteValue } from './price-text';

/** `_outcome`: compare the site price with `expected`; below the reference depends on the SKU age. */
export function outcome(
  c: PriceCore, prod: CheckProduct, odoo: OdooProduct, expected: number, ruleText: string, basis: readonly string[],
  opts: { failReason?: string | null; detail?: Record<string, unknown> | null; age?: readonly [SkuAge, string] | null } = {},
): CheckResult {
  const price = prod.price!;
  const r = checkResult(PRICE, PASS, '', { site_value: siteValue(prod), rule_text: ruleText, basis: [...basis], detail: opts.detail ?? {} });
  if (samePrice(price, expected)) return r;
  const expectedText = (): string => opts.failReason || `Expected ${money(expected)} (${ruleText}), site shows ${money(price)}`;
  if (price > expected) {
    r.status = FAIL;
    r.reason = expectedText();
    return r;
  }
  const [age, why] = opts.age ?? skuAge(c, odoo);
  r.basis.push(`Age: ${why}`);
  if (age === 'old') {
    r.reason = `Old SKU – below standard price (permanent sale list): ${money(price)} vs ${money(expected)}`;
  } else if (age === 'mixed') {
    r.status = MANUAL;
    r.reason = `${why} – site ${money(price)} is below ${money(expected)}`;
  } else if (age === 'new') {
    // Vi: the old/new cut-off is approximate, so a lower price on a newer SKU is raised for a manual check.
    r.status = MANUAL;
    r.reason = `${expectedText()} – below the reference, SKU not counted as old (${why}); check if it is on the permanent sale list`;
  } else {
    r.status = MANUAL;
    r.reason = `Site ${money(price)} is below ${money(expected)} and the SKU age is unknown: ${why}`;
  }
  return r;
}

/** `_by_age`: a price that depends on SKU age, `{old: X, new: Y}`. */
function byAge(c: PriceCore, prod: CheckProduct, odoo: OdooProduct, label: string, table: { old: number; new: number }, basis: string[]): MainPrice {
  const [oldP, newP] = [table.old, table.new];
  const both: ReadonlySet<number> = new Set([oldP, newP]);
  const rtAll = `${label} = ${money(oldP)} (old) / ${money(newP)} (new)`;
  const [age, why] = skuAge(c, odoo);
  const price = prod.price!;
  const sv = siteValue(prod);
  if (age === 'old' || age === 'new') {
    const exp = age === 'old' ? oldP : newP;
    const other = age === 'old' ? newP : oldP;
    if (!samePrice(price, exp) && samePrice(price, other)) {
      const reason = `Site ${money(price)} is the ${age === 'old' ? 'new' : 'old'}-line price, but the SKU counts as ${age} ` +
        `(${why}) – rule says ${money(exp)}, check manually`;
      return [checkResult(PRICE, MANUAL, reason, { site_value: sv, rule_text: rtAll, basis: [...basis, `Age: ${why}`] }), both, 'fixed'];
    }
    return [outcome(c, prod, odoo, exp, `${label} · ${age} = ${money(exp)}`, basis), exp, 'fixed'];
  }
  const b = [...basis, `Age: ${why}`];
  if (samePrice(price, oldP) || samePrice(price, newP)) {
    return [checkResult(PRICE, PASS, '', { site_value: sv, rule_text: rtAll, basis: b }), both, 'fixed'];
  }
  const reason = `SKU age unknown (${why}); site ${money(price)} matches neither ${money(oldP)} (old) nor ${money(newP)} (new)`;
  return [checkResult(PRICE, MANUAL, reason, { site_value: sv, rule_text: rtAll, basis: b }), both, 'fixed'];
}

/** `_fixed`: the rule price for (configuration, variant, license); NO_REFERENCE when that version has no price. */
export function fixed(
  c: PriceCore, prod: CheckProduct, odoo: OdooProduct, cfg: string, variant: string | null, table: LicensePrices | undefined,
  licensed: boolean, basis: string[], age: readonly [SkuAge, string] | null = null,
): MainPrice {
  if (table === undefined) throw new Error(`KeyError: no price table for ${cfg} ${variant ?? ''}`.trim());
  const label = [cfg, variant, licLabel(licensed)].filter((x) => x).join(' · ');
  const exp = table[licKey(licensed)];
  if (exp === null || exp === undefined) {
    const reason = `No ${licLabel(licensed)} price for ${cfg}${variant ? ' · ' + variant : ''} yet – please provide`;
    const detail = { missing: { configuration: cfg, variant, license: licLabel(licensed) } };
    return [checkResult(PRICE, NO_REFERENCE, reason, { site_value: siteValue(prod), rule_text: label, basis, detail }), null, 'fixed'];
  }
  if (typeof exp === 'object') return byAge(c, prod, odoo, label, exp, basis);
  return [outcome(c, prod, odoo, exp, `${label} = ${money(exp)}`, basis, { age }), exp, 'fixed'];
}
