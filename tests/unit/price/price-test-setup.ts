// Port of the module-level setup of tests/test_price.py: real rule files, the COMPONENTS lookup, prod(), run().
import type { CheckResult } from '@/lib/checks/model';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { CheckProduct } from '@/lib/domain/product';
import { PRICE } from '@/lib/domain/check-items';
import { loadPriceRules } from '@/lib/rules/rule-sets';
import type { PeerIndexApi } from '../../helpers/contracts/checks-contract';
import { portedModule } from '../../helpers/ported-module';

export const [RETAIL, BUNDLES, SETTINGS] = loadPriceRules();

/** Component SKUs referenced by sets/packs/bundles. */
export const COMPONENTS: Record<string, OdooProduct> = {
  LP2432: { sku: 'LP2432', product_configuration: 'Lovepop Card', product_type: 'Lovepop Classic Card' },
  PD15997: { sku: 'PD15997', product_configuration: 'Not Applicable', product_type: 'Design Sentiment' },
  LP13685: { sku: 'LP13685', product_configuration: 'Lovepop Card', product_type: 'Lovepop Classic Card' },
  LP13686: { sku: 'LP13686', product_configuration: 'Lovepop Card', product_type: 'Lovepop Classic Card' },
  LP6753: { sku: 'LP6753', product_configuration: 'Lovepop Card', product_type: 'Lovepop Classic Card' },
  LP8502: { sku: 'LP8502', product_configuration: 'Lovepop Card', product_type: 'Lovepop Classic Card' },
  CP8511: { sku: 'CP8511', product_configuration: 'Suncatcher Bouquet', product_type: 'Suncatcher Bouquet' },
  LP9001: { sku: 'LP9001', product_configuration: 'Plushpop Card', product_type: 'Removable Plushpop Card' },
  LP9002: { sku: 'LP9002', product_configuration: 'Plushpop Card', product_type: 'Plushpop Card' },
  CP6200: { sku: 'CP6200', product_configuration: 'Wreaths', product_type: 'Centerpiece' },
  CP7000: { sku: 'CP7000', product_configuration: 'Bouquet', product_type: 'Bouquet' },
  LP16001: { sku: 'LP16001', product_configuration: 'Light & Music Card', product_type: 'Light-Up Pop-Up Card',
    front_end_name: 'Jingle Music and Lights Pop-Up Card' },
};

export const priceModule = () => portedModule('lib/checks/price/index.ts');

export async function newPeerIndex(opts?: { ready?: boolean }): Promise<PeerIndexApi> {
  const { PeerIndex } = await priceModule();
  return new PeerIndex(opts);
}

async function checker(peers?: PeerIndexApi) {
  const { PriceChecker, PeerIndex } = await priceModule();
  return new PriceChecker(RETAIL, BUNDLES, SETTINGS, (sku) => COMPONENTS[sku], {
    peers: peers ?? new PeerIndex(), licenseNames: new Set(['Star Wars', 'Harry Potter']),
    occasionNames: new Set(['Birthday', 'Mother’s Day']),
  });
}

export interface ProdOpts {
  title?: string; ptype?: string | null; license?: string | null; components?: string[]; compare_at?: number | null;
  flash?: boolean | null; description?: string; unit_count?: number | null; occasion?: string | null;
  retail?: number | null; odoo_compare?: number | null; msrp?: number | null; extra?: Partial<OdooProduct>;
}
export type TestProduct = CheckProduct & { odoo: OdooProduct | null; variant_count: number; metafields: Record<string, unknown> };

/** test_price.prod(sku, cfg, price, title="X", ptype=None, license=None, components=(), …, **extra). */
export function prod(sku: string, cfg: string, price: number, o: ProdOpts = {}): TestProduct {
  const odoo: OdooProduct = {
    sku, product_configuration: cfg, product_type: o.ptype ?? null, license_name: o.license || 'Not Applicable',
    components: (o.components ?? []).map((c) => ({ sku: c, qty: 1 })), unit_count: o.unit_count ?? null,
    occasion: o.occasion ?? null, retail_price: o.retail == null ? price : o.retail,
    compare_at_price: o.odoo_compare ?? null, original_msrp: o.msrp ?? null, shopify_status: 'Active',
    sales_channels: 'Online Store', ...o.extra,
  };
  return { handle: sku.toLowerCase(), sku, title: o.title ?? 'X', price, compare_at_price: o.compare_at ?? null,
    flash_sale: o.flash === undefined ? false : o.flash, variant_count: 1, description_text: o.description ?? '',
    metafields: {}, odoo };
}

/** {r.check_item: r for r in checker(peers).check(p)} */
export async function run(p: CheckProduct, peers?: PeerIndexApi): Promise<Record<string, CheckResult>> {
  const c = await checker(peers);
  return Object.fromEntries(c.check(p).map((r) => [r.check_item, r]));
}

export async function price(p: CheckProduct, peers?: PeerIndexApi): Promise<CheckResult> {
  return (await run(p, peers))[PRICE]!;
}
