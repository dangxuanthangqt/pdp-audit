// Odoo cross-checks (Python `PriceChecker._msrp`, `_retail_check`, `_compare_at_check`).

import { checkResult, FAIL, MANUAL, money, PASS, samePrice, SKIPPED, type CheckResult } from '@/lib/checks/model';
import { ODOO_COMPARE, ODOO_MSRP, ODOO_RETAIL } from '@/lib/domain/check-items';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { CheckProduct } from '@/lib/domain/product';
import type { PriceKind, RefPrice } from './price-core';
import { positiveNum } from './price-text';

/** `odoo_msrp`: Odoo x_original_msrp_price vs the rule's reference price(s). */
export function msrpCheck(odoo: OdooProduct, ref: RefPrice, kind: PriceKind): CheckResult {
  const msrp = positiveNum(odoo.original_msrp);
  const sv = msrp ? money(msrp) : '–';
  if (kind === 'pack' || kind === 'mode') {
    return checkResult(ODOO_MSRP, SKIPPED, 'Pack/bundle/peer-mode item – Odoo original price is not a single reference', { site_value: sv });
  }
  if (ref === null) return checkResult(ODOO_MSRP, SKIPPED, 'No reference price to compare', { site_value: sv });
  if (!msrp) return checkResult(ODOO_MSRP, MANUAL, 'Missing price in Odoo (x_original_msrp_price)', { site_value: sv });
  const refs = typeof ref === 'number' ? [ref] : [...ref].sort((a, b) => a - b);
  const listed = refs.map((r) => money(r)).join(' or ');
  const rt = `Reference ${listed}`;
  if (refs.some((r) => samePrice(msrp, r))) return checkResult(ODOO_MSRP, PASS, '', { site_value: sv, rule_text: rt });
  return checkResult(ODOO_MSRP, FAIL, `Odoo original price ${money(msrp)}, rule ${listed}`, { site_value: sv, rule_text: rt });
}

/** `odoo_retail`: site selling price vs Odoo retail_price. */
export function retailCheck(prod: CheckProduct, odoo: OdooProduct): CheckResult {
  const retail = positiveNum(odoo.retail_price);
  const sv = money(prod.price);
  const rt = `Odoo retail_price ${retail ? money(retail) : '–'}`;
  if (!retail) return checkResult(ODOO_RETAIL, MANUAL, 'Missing price in Odoo (retail_price)', { site_value: sv, rule_text: rt });
  if (samePrice(prod.price, retail)) return checkResult(ODOO_RETAIL, PASS, '', { site_value: sv, rule_text: rt });
  return checkResult(ODOO_RETAIL, FAIL, `Site ${money(prod.price)}, Odoo ${money(retail)} – sync issue?`, { site_value: sv, rule_text: rt });
}

/** `odoo_compare_at`: site compare-at price vs Odoo x_compare_at_price. */
export function compareAtCheck(prod: CheckProduct, odoo: OdooProduct): CheckResult {
  const siteC = positiveNum(prod.compare_at_price);
  const odooC = positiveNum(odoo.compare_at_price);
  const sv = siteC ? money(siteC) : 'none';
  const odooText = odooC ? money(odooC) : 'none';
  const rt = `Odoo x_compare_at_price ${odooText}`;
  if ((siteC === null && odooC === null) || samePrice(siteC, odooC)) return checkResult(ODOO_COMPARE, PASS, '', { site_value: sv, rule_text: rt });
  return checkResult(ODOO_COMPARE, MANUAL, `Site compare-at ${sv}, Odoo ${odooText}`, { site_value: sv, rule_text: rt });
}
