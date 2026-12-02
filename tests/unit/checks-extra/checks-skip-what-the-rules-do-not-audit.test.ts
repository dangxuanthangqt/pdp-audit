// Since the cutover the checks skip the configurations the rules mark `audited: false` (derived skip list, read with
// the other check rules in one reading): switching a product type to not audited in the rules makes every check of
// its products SKIPPED, and its products leave the peer and name indexes, with no code change.
import { expect, it } from 'vitest';
import { buildCheckers, loadCheckRules, type CatalogInput } from '@/lib/checks/context';
import { SKIPPED } from '@/lib/checks/model';
import { checkProduct } from '@/lib/checks/runner';
import { PRICE } from '@/lib/domain/check-items';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { createModelRuleSource } from '@/lib/rules/sources/model-rule-source';
import { seedRuleModel } from '../../helpers/seed-rule-model';

const REFRESHED = '2026-11-17T14:21:17';
const card: OdooProduct = { sku: 'LC1', product_configuration: 'Lovepop Card', retail_price: 13, license_name: 'Not Applicable', shopify_status: 'Active' };
const row = { handle: 'card', sku: 'LC1', title: 'Card', price: 13, variant_count: 1, flash_sale: false, last_seen_at: REFRESHED };
const input: CatalogInput = { odoo: new Map([['LC1', card]]), products: [row], catalogRefreshedAt: REFRESHED };

function rulesWithCardNotAudited() {
  const model = seedRuleModel();
  const p = model.productTypes.find((t) => t.configuration === 'Lovepop Card')!;
  Object.assign(p, { audited: false, group: 'not-audited' });
  delete p.price;
  delete p.name;
  const loaded = loadAllRules({ source: createModelRuleSource(model) });
  expect(loaded.errors).toEqual([]);
  return loadCheckRules(loaded);
}

it('a product type audited in the seed is checked; switched to not audited in the rules, it is skipped', () => {
  const before = checkProduct(buildCheckers(input), { ...row, odoo: card });
  expect(before.find((r) => r.check_item === PRICE)!.status).not.toBe(SKIPPED);
  const checkers = buildCheckers(input, rulesWithCardNotAudited());
  const after = checkProduct(checkers, { ...row, odoo: card });
  expect(after.find((r) => r.check_item === PRICE)).toMatchObject({ status: SKIPPED, reason: 'Not audited: Lovepop Card' });
  expect([...checkers.name.index!.info.keys()]).toEqual([]);
});
