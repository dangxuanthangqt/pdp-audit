// Which product and which rule the rules spec changes, chosen at run time from the real data of this run's database copy.
// The change must surely flip the result of the chosen product, whatever the real prices are:
//   - a product whose price check is PASS, non-licensed (Odoo), with no title variant (so the profile's own non-license
//     price is the one that was compared), of a profile whose own non-license price is a plain number;
//   - the new price is 1 USD: the product sells for more, and selling price > expected is FAIL, old SKU or not.

import type { APIRequestContext } from '@playwright/test';
import { productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import { exportedRules } from '../../e2e/support/rules-import-files';
import { queryAll } from '../../e2e/support/test-database';
import { membersOf } from './scan-result-invariants';

export const NEW_PRICE = 1;

export interface RuleTarget {
  collection: string;
  handle: string;
  title: string;
  configuration: string;
  slug: string;
  /** The profile's own non-license price now. */
  oldPrice: number;
  before: { status: string; site_value: string | null; rule_text: string | null };
}

interface Candidate {
  handle: string;
  title: string;
  configuration: string;
  status: string;
  site_value: string | null;
  rule_text: string | null;
}

/** First product of the target collections that fits, or null (the spec then skips with the reason). */
export async function pickRuleTarget(request: APIRequestContext, collections: string[], avoid: string[]): Promise<RuleTarget | null> {
  const units = new Map((await exportedRules(request)).units.map((u) => [u.unit, u.value]));
  for (const collection of collections) {
    const members = new Set(membersOf(collection).map((m) => m.handle));
    const found = queryAll<Candidate>(
      `SELECT c.handle AS handle, p.title AS title, o.configuration AS configuration, c.status AS status, c.site_value AS site_value, c.rule_text AS rule_text
       FROM check_results c JOIN products p ON p.handle = c.handle JOIN odoo_products o ON o.sku = p.sku
       WHERE c.check_item = 'price' AND c.status = 'PASS' AND o.configuration <> '' AND p.price > ?
         AND c.basis LIKE '%License: none%' AND c.basis NOT LIKE '%Variant:%' ORDER BY c.handle`,
      NEW_PRICE,
    );
    for (const c of found) {
      if (!members.has(c.handle) || avoid.includes(c.handle)) continue;
      const slug = productTypeSlug(c.configuration);
      const price = (units.get(`product-types/${slug}`) as { price?: { method?: string; prices?: { non_license?: unknown } } } | undefined)?.price;
      const old = price?.method === 'fixed' ? price.prices?.non_license : undefined;
      if (typeof old !== 'number' || old === NEW_PRICE) continue;
      return {
        collection, handle: c.handle, title: c.title, configuration: c.configuration, slug, oldPrice: old,
        before: { status: c.status, site_value: c.site_value, rule_text: c.rule_text },
      };
    }
  }
  return null;
}
