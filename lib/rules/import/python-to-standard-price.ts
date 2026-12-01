// retail_prices.yaml + bundle_prices.yaml → the `price` of each product type. A configuration's keys must form one of
// the shapes surveyed in phase 02 (table below); any other combination is refused, so a new shape in the Python file
// stops the sync instead of being guessed. Every old `null` price becomes `unknown` ("not confirmed"); only an
// annotation turns one into `not-sold`. Absent keys stay absent. Packs go to the product type named by their
// `configuration` (method pack or mode only); card + bouquet bundles go to `bouquet-and-card-bundle` (method pack).

import { productTypeUnitKey, type RuleIssue } from '../rule-issue';
import type { BundleRules } from '../rule-sets';
import type { ConfigurationRule, LicensePrices, PriceValue, RetailRules } from '../schemas-price';
import { UNKNOWN_PRICE } from '../standard/price-token';
import { productTypeSlug } from '../standard/product-type-slug';
import { importError, SOURCE_SHAPE_UNKNOWN } from './import-issues';

type Obj = Record<string, unknown>;

/** Surveyed key combinations (keys sorted, `method=<value>` for method) → the model's price method. */
const SURVEYED_SHAPES: Readonly<Record<string, string>> = {
  'prices+single_item': 'fixed',
  prices: 'fixed',
  'prices+title_variants': 'fixed',
  'prices+single_item+title_variants': 'fixed',
  'manual_prices+prices+title_variants': 'fixed',
  variants: 'variants',
  'method=wreath_age+variants': 'wreath_age',
  'allowed+method=nesting': 'nesting',
  'method=mode': 'peer_mode',
  'fixed_by_pack_size+method=mode': 'peer_mode',
  by_pack_size: 'by_pack_size',
  by_variant_keyword: 'by_variant_keyword',
  'method=pack': 'pack',
  'method=skip': 'skip',
};

/** Product type that takes `card_bouquet_bundles` (slug of "Bouquet & Card Bundle"). */
export const CARD_BOUQUET_BUNDLE_SLUG = 'bouquet-and-card-bundle';

export const shapeOf = (rule: ConfigurationRule): string =>
  Object.keys(rule).sort().map((k) => (k === 'method' ? `method=${rule.method}` : k)).join('+');

const token = (v: PriceValue | null | undefined) => (v === null ? UNKNOWN_PRICE : v);
const amount = (v: number | null) => (v === null ? UNKNOWN_PRICE : v);
/** `{non_license, license}` with tokens; absent keys stay absent. */
const prices = (p: LicensePrices): Obj => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, token(v)]));
const mapValues = <T>(o: Readonly<Record<string, T>>, f: (v: T) => unknown): Obj => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
const sized = (m: ReadonlyMap<number, LicensePrices>) => [...m].map(([size, p]) => ({ size, ...prices(p) }));
const opt = (key: string, v: unknown): Obj => (v === undefined ? {} : { [key]: v });

export interface PackLists {
  /** Configuration → its packs in file order (model `PackEntry` shape). */
  packs: Map<string, Obj[]>;
  /** The card + bouquet bundles, for `bouquet-and-card-bundle`. */
  bundles: Obj[] | undefined;
}

/** bundle_prices.yaml split by product type; a pack whose configuration cannot hold packs is refused. */
export function packListsOf(bundle: BundleRules, retail: RetailRules, issues: RuleIssue[]): PackLists {
  const file = 'rules/bundle_prices.yaml';
  const packs = new Map<string, Obj[]>();
  for (const p of bundle.packs ?? []) {
    const method = retail[p.configuration]?.method;
    if (method !== 'pack' && method !== 'mode') {
      const why = retail[p.configuration] ? `its retail rule is not method pack or mode` : 'no such configuration in retail_prices.yaml';
      issues.push(importError(SOURCE_SHAPE_UNKNOWN, file, 'packs', `pack ${JSON.stringify(p.name)} names ${JSON.stringify(p.configuration)}: ${why}`));
      continue;
    }
    const entry = { name: p.name, ...opt('subtype', p.subtype), size: p.size, non_license: amount(p.non_license), license: amount(p.license) };
    packs.set(p.configuration, [...(packs.get(p.configuration) ?? []), entry]);
  }
  const bundles = bundle.card_bouquet_bundles?.map((b) => ({ name: b.name, card: b.card, bouquet: b.bouquet, non_license: amount(b.non_license), license: amount(b.license) }));
  const holder = Object.keys(retail).find((c) => productTypeSlug(c) === CARD_BOUQUET_BUNDLE_SLUG);
  if (bundles && (holder === undefined || retail[holder]?.method !== 'pack')) {
    issues.push(importError(SOURCE_SHAPE_UNKNOWN, file, 'card_bouquet_bundles', `card + bouquet bundles need a configuration with slug ${CARD_BOUQUET_BUNDLE_SLUG} and method pack`));
  }
  return { packs, bundles };
}

/** The model `price` of one configuration (undefined: not audited, or no retail rule). */
export function priceOf(cfg: string, rule: ConfigurationRule, lists: PackLists, issues: RuleIssue[]): Obj | undefined {
  const unit = productTypeUnitKey(productTypeSlug(cfg));
  const shape = shapeOf(rule);
  const method = SURVEYED_SHAPES[shape];
  if (method === undefined) {
    issues.push(importError(SOURCE_SHAPE_UNKNOWN, unit, 'price', `retail rule shape ${shape} is not in the surveyed table (extend the survey, the model and the importer first)`));
    return undefined;
  }
  const packs = lists.packs.get(cfg);
  const packList = packs ? { packs } : {};
  switch (method) {
    case 'skip':
      return undefined;
    case 'fixed':
      return {
        method,
        prices: prices(rule.prices!),
        ...opt('single_item', rule.single_item),
        ...opt('title_variants', rule.title_variants?.map((t) => ({ keyword: t.keyword, name: t.name, prices: prices(t.prices) }))),
        ...opt('manual_prices', rule.manual_prices && (['non_license', 'license'] as const).flatMap((license) => [...(rule.manual_prices![license] ?? [])].map(([price, note]) => ({ license, price, note })))),
      };
    case 'variants':
    case 'wreath_age':
      return { method, variants: mapValues(rule.variants!, prices) };
    case 'nesting':
      return { method, allowed: { non_license: [...rule.allowed!.non_license], license: amount(rule.allowed!.license) } };
    case 'peer_mode':
      return { method, ...opt('fixed_by_pack_size', rule.fixed_by_pack_size && sized(rule.fixed_by_pack_size)), ...packList };
    case 'by_pack_size':
      return { method, by_pack_size: sized(rule.by_pack_size!) };
    case 'by_variant_keyword':
      return { method, by_variant_keyword: mapValues(rule.by_variant_keyword!, prices) };
    default: {
      const bundles = productTypeSlug(cfg) === CARD_BOUQUET_BUNDLE_SLUG ? lists.bundles : undefined;
      return { method: 'pack', ...packList, ...opt('card_bouquet_bundles', bundles) };
    }
  }
}
