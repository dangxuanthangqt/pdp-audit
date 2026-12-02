// Price checks (Python `audit/checks/price.py`). Rules: docs/business-rules/PRICING_RULES.md, rules/*.yaml.
//
// A product passed to the checker has the storefront fields (handle, sku, title, price, compare_at_price,
// flash_sale [true/false/null = PDP not fetched], variant_count, description_text, metafields) and `odoo` (record or null).

import { checkResult, FAIL, MANUAL, samePrice, SKIPPED, type CheckResult } from '@/lib/checks/model';
import { ODOO_COMPARE, ODOO_RETAIL, PRICE, PRICE_ITEMS } from '@/lib/domain/check-items';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { CheckProduct } from '@/lib/domain/product';
import { normQuotesPrice } from '@/lib/py-compat/quotes';
import type { BundleRules, PriceSettings, RetailRules } from '@/lib/rules/rule-sets';
import type { TitleEdgeCase } from '@/lib/rules/schemas-price';
import { configurationOf, isAuditSkipped } from '@/lib/matching/skip-list';
import { currentSkipConfigurations } from '@/lib/rules/skip-configurations';
import { isNotSetValue } from '@/lib/sources/odoo-fields';
import { pyStr } from '@/lib/py-compat/py-repr';
import { mainPrice } from './main-price';
import { compareAtCheck, msrpCheck, retailCheck } from './odoo-cross';
import { peerKey } from './peer-bundle';
import { PeerIndex, type PeerKey } from './peer-index';
import { skuAge, type PriceCore } from './price-core';
import { priceSignals } from './price-signals';
import { isNoOccasion, siteValue } from './price-text';

export { PeerIndex, type PeerKey };

export interface PriceCheckerOptions {
  peers?: PeerIndex | null;
  licenseNames?: Iterable<string | null | undefined>;
  occasionNames?: Iterable<string | null | undefined>;
  /** The configurations not audited (default: the rules the app runs on now). */
  skipConfigurations?: ReadonlySet<string>;
}

const FLASH_UNKNOWN = ' (Flash Sale status unknown – PDP page not fetched)';

export class PriceChecker implements PriceCore {
  readonly packs: PriceCore['packs'];
  readonly cardBouquets: PriceCore['cardBouquets'];
  readonly oldMax: number;
  readonly wreathNewMin: number;
  readonly edgeCases: readonly TitleEdgeCase[];
  readonly licenseNames: ReadonlySet<string>;
  readonly occasionNames: ReadonlySet<string>;
  readonly skip: ReadonlySet<string>;
  /** Set after construction by the context builder (the index needs `peerKey` of this checker), like Python. */
  peers: PeerIndex | null;

  constructor(
    readonly retail: RetailRules,
    bundles: BundleRules,
    settings: Partial<PriceSettings>,
    readonly lookup: (sku: string) => OdooProduct | null | undefined,
    opts: PriceCheckerOptions = {},
  ) {
    this.packs = bundles.packs ?? [];
    this.cardBouquets = bundles.card_bouquet_bundles ?? [];
    this.oldMax = Math.trunc(settings.old_sku_max ?? 5000);
    this.wreathNewMin = Math.trunc(settings.wreath_new_min ?? 5500);
    this.edgeCases = [...(settings.title_edge_cases ?? [])];
    this.peers = opts.peers ?? null;
    this.skip = opts.skipConfigurations ?? currentSkipConfigurations();
    this.licenseNames = new Set([...(opts.licenseNames ?? [])].filter((n): n is string => !!n && !isNotSetValue(n)));
    this.occasionNames = new Set([...(opts.occasionNames ?? [])].filter((o) => !isNoOccasion(o)).map((o) => normQuotesPrice(o)));
  }

  /** The five price items of one product. */
  check(prod: CheckProduct): CheckResult[] {
    const odoo = prod.odoo;
    const cfg = configurationOf(odoo);
    const sv = siteValue(prod);
    if (isAuditSkipped(odoo, this.skip)) return PRICE_ITEMS.map((i) => checkResult(i, SKIPPED, `Not audited: ${pyStr(cfg)}`, { site_value: sv }));
    if (prod.flash_sale) return PRICE_ITEMS.map((i) => checkResult(i, SKIPPED, 'Flash Sale – price not checked', { site_value: sv }));
    if (odoo === null || odoo === undefined) {
      return [checkResult(PRICE, MANUAL, 'Not in Odoo export – cannot check', { site_value: sv }),
        ...PRICE_ITEMS.slice(1).map((i) => checkResult(i, SKIPPED, 'Not in Odoo export', { site_value: sv }))];
    }
    const [main, ref, kind] = mainPrice(this, prod, odoo, cfg);
    const results = [main, priceSignals(this, prod, odoo, cfg), msrpCheck(odoo, ref, kind), retailCheck(prod, odoo), compareAtCheck(prod, odoo)];
    // PDP HTML not fetched: a mismatch may be a Flash Sale. Flash prices are not in Odoo, so this only matters when the
    // site price differs from Odoo retail_price.
    if ((prod.flash_sale === null || prod.flash_sale === undefined) && !samePrice(prod.price, odoo.retail_price)) {
      for (const r of results) {
        if ((r.check_item === PRICE || r.check_item === ODOO_RETAIL || r.check_item === ODOO_COMPARE) && (r.status === FAIL || r.status === MANUAL)) {
          r.status = MANUAL;
          r.reason += FLASH_UNKNOWN;
        }
      }
    }
    return results;
  }

  /** Group key for the peer index, or null when the product does not take part (`peer_key`). */
  peerKey(prod: CheckProduct, odoo: OdooProduct): PeerKey | null {
    return peerKey(this, prod, odoo);
  }

  /** 'old' / 'new' / 'mixed' / null with an explanation (`sku_age`). */
  skuAge(odoo: OdooProduct): ReturnType<typeof skuAge> {
    return skuAge(this, odoo);
  }
}
