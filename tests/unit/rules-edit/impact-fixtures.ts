// A small database for the impact tests: the real rules (the seed, as a database), five products of collection "xmas"
// (one Lovepop Card at 13, four Plushpop Cards at 19) with their Odoo records, and the check results the REAL checkers
// stored for them: the "last scan" the impact is measured on. Nothing is faked: checkers, rules and SQLite are real.
import type { DbHandle } from '@/lib/db/client';
import type { RuleChange } from '@/lib/rules/edit/prepare-rule-change';
import { checkCollection } from '@/lib/scan/check-collection';
import { insertOdoo, seedWeb } from '../../helpers/builders';
import { exec } from '../../helpers/memory-db';
import { useTempDb } from '../db/helpers/temp-db';
import { CARD, seededDb } from './rule-drafts-fixtures';
import { entryOf, realFileJson } from './rules-edit-fixtures';

const EXTRA: [handle: string, sku: string, title: string][] = [
  ['owl', 'LP16004', 'Wise Owl Plushpop Card'],
  ['fox', 'LP16005', 'Clever Fox Plushpop Card'],
];

/** `seedWeb` (penguin, moose, tree) plus owl and fox, all in collection "xmas", then the results of a check. */
export async function impactDb(temp: ReturnType<typeof useTempDb>): Promise<DbHandle> {
  const h = seededDb(temp);
  seedWeb(h);
  EXTRA.forEach(([handle, sku, title], i) => {
    exec(h, 'INSERT INTO products(handle, sku, title, price, available, variant_count, image_urls, flash_sale, description_text, cover_text, inside_text, last_seen_at) ' +
      "VALUES(?,?,?,19,1,1,'[]',0,'A festive card.','Merry Christmas','Blank','2026-11-12T09:00:00')", handle, sku, title);
    exec(h, "INSERT INTO collection_products(collection, handle, position) VALUES('xmas',?,?)", handle, 3 + i);
    insertOdoo(h, sku, 'Plushpop Card', null, 1, {
      sku, product_configuration: 'Plushpop Card', license_name: 'Not Applicable', retail_price: 19, original_msrp: 19,
      front_end_name: title, shopify_status: 'Active', sales_channels: 'Online Store', components: [],
    }, ['retail_price']);
  });
  await checkCollection(h, 'xmas');
  return h;
}

/** The Lovepop Card at 14 instead of 13 (non-license): only `tree` is a Lovepop Card, and it is sold at 13. */
export function cardAt14(): RuleChange {
  const card = entryOf(realFileJson(), CARD);
  (card.value.price as { prices: { non_license: number } }).prices.non_license = 14;
  return { kind: 'unit', unit: CARD, value: card.value };
}

export const statusOf = (h: DbHandle, handle: string, item: string): string | undefined =>
  (h.sqlite.prepare('select status from check_results where handle=? and check_item=?').get(handle, item) as { status: string } | undefined)?.status;
