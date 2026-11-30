// State every price helper reads (the attributes of Python `PriceChecker`) and the component / SKU-age helpers
// (`_is_sentiment`, `_design_components`, `_design_types`, `_plushpop_removable_odoo`, `sku_age`).

import type { CheckResult } from '@/lib/checks/model';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { BundleRules, RetailRules } from '@/lib/rules/rule-sets';
import type { TitleEdgeCase } from '@/lib/rules/schemas-price';
import { pyMatch } from '@/lib/py-compat/regex-match';
import { pyRegex } from '@/lib/py-compat/unicode-regex';
import { pyTruthy } from '@/lib/py-compat/py-repr';
import type { PeerIndex } from './peer-index';
import { skuNumber } from './price-text';

export interface PriceCore {
  readonly retail: RetailRules;
  readonly packs: NonNullable<BundleRules['packs']>;
  readonly cardBouquets: NonNullable<BundleRules['card_bouquet_bundles']>;
  readonly oldMax: number;
  readonly wreathNewMin: number;
  readonly edgeCases: readonly TitleEdgeCase[];
  readonly lookup: (sku: string) => OdooProduct | null | undefined;
  readonly peers: PeerIndex | null;
  readonly licenseNames: ReadonlySet<string>;
  readonly occasionNames: ReadonlySet<string>;
}

/** Reference price(s) for the MSRP cross-check: one price, a set of prices ({old, new}, nesting) or none. */
export type RefPrice = number | ReadonlySet<number> | null;
/** How the main price was decided; "pack" and "mode" skip the MSRP cross-check. */
export type PriceKind = 'fixed' | 'pack' | 'mode' | 'nesting';
export type MainPrice = readonly [result: CheckResult, ref: RefPrice, kind: PriceKind];

export function isSentiment(c: PriceCore, sku: string): boolean {
  if (sku.toUpperCase().startsWith('PD')) return true;
  const o = c.lookup(sku);
  return pyTruthy(o) && o!.product_type === 'Design Sentiment';
}

const componentSkus = (odoo: OdooProduct): string[] => (odoo.components ?? []).map((x) => x.sku);

/** Non-sentiment components, as their own Odoo records (or `{sku}` when not in the export). */
export function designComponents(c: PriceCore, odoo: OdooProduct): OdooProduct[] {
  const out: OdooProduct[] = [];
  for (const sku of componentSkus(odoo)) {
    if (isSentiment(c, sku)) continue;
    const o = c.lookup(sku);
    out.push(pyTruthy(o) ? o! : { sku });
  }
  return out;
}

function designTypes(c: PriceCore, odoo: OdooProduct): unknown[] {
  const comps = designComponents(c, odoo);
  if (comps.length) return comps.map((x) => x.product_type).filter(pyTruthy);
  return pyTruthy(odoo.product_type) ? [odoo.product_type] : [];
}

/** True = removable, false = standard, null = the Odoo product type does not say. */
export function plushpopRemovableOdoo(c: PriceCore, odoo: OdooProduct): boolean | null {
  const types = designTypes(c, odoo);
  if (types.includes('Removable Plushpop Card')) return true;
  if (types.includes('Plushpop Card')) return false;
  return null;
}

export type SkuAge = 'old' | 'new' | 'mixed' | null;

/** `sku_age`: 'old' / 'new' / 'mixed' / null (unknown), with an explanation. */
export function skuAge(c: PriceCore, odoo: OdooProduct): [SkuAge, string] {
  const sku = (pyTruthy(odoo.sku) ? odoo.sku : '') as string;
  const prefix = pyMatch(pyRegex('[A-Za-z]*'), sku)!.text.toUpperCase();
  if (prefix === 'VB' || prefix === 'PA') {
    const comps = componentSkus(odoo).filter((s) => !isSentiment(c, s));
    if (!comps.length) return [null, `${sku} is a set/pack SKU without design components in Odoo`];
    const old: string[] = [];
    const neu: string[] = [];
    const unknown: string[] = [];
    for (const s of comps) {
      const n = skuNumber(s);
      (n === null ? unknown : n <= c.oldMax ? old : neu).push(s);
    }
    if (unknown.length) return [null, `No number in component SKU(s): ${unknown.join(', ')}`];
    if (old.length && neu.length) return ['mixed', `Pack mixes old and new SKUs: ${old.join(', ')} old; ${neu.join(', ')} new`];
    const age = old.length ? 'old' : 'new';
    return [age, `Components ${comps.join(', ')} → ${age} (≤ ${c.oldMax} = old)`];
  }
  const n = skuNumber(sku);
  if (n === null) return [null, `No number in SKU ${sku}`];
  return [n <= c.oldMax ? 'old' : 'new', `SKU number ${n} ${n <= c.oldMax ? '≤' : '>'} ${c.oldMax}`];
}
