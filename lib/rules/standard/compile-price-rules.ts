// Product types → old retail_prices.yaml and bundle_prices.yaml objects (before the old schemas re-parse them).
//   fixed → prices (+ single_item, title_variants, manual_prices)   variants → variants   wreath_age → method + variants
//   nesting → method + allowed   peer_mode → method: mode (+ fixed_by_pack_size)   by_pack_size / by_variant_keyword
//   pack → method: pack   not audited → method: skip
// `packs` of pack / peer_mode product types and `card_bouquet_bundles` of pack ones go to the bundle file, in product
// type order. Tokens become null, absent keys stay absent, an empty integer-keyed list drops its key.

import { DUPLICATE_LIST_KEY, type RuleIssue } from '../rule-issue';
import { compileAmount, compilePrice } from './price-token';
import { optionalKey, uniqueKeyed } from './compile-keyed-entries';
import type { ProductType } from './schemas-product-type';
import type { LicensePrices, ManualPrice, SizedPrices } from './schemas-product-type-price';
import type { SharedParams } from './schemas-shared';

/** A product type with its unit key, in compile order (slug). */
export interface CompileProductType {
  readonly product: ProductType;
  readonly unit: string;
}

type Obj = Record<string, unknown>;

function licensePrices(p: LicensePrices): Obj {
  return {
    ...optionalKey('non_license', p.non_license === undefined ? undefined : compilePrice(p.non_license)),
    ...optionalKey('license', p.license === undefined ? undefined : compilePrice(p.license)),
  };
}

const recordOf = <T>(o: Readonly<Record<string, T>>, f: (v: T) => unknown): Obj => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));

function sizeMap(list: readonly SizedPrices[] | undefined, unit: string, listPath: string, issues: RuleIssue[]) {
  if (!list?.length) return undefined;
  const at = { unit, listPath, keyField: 'size', code: DUPLICATE_LIST_KEY, label: String };
  return new Map(uniqueKeyed(list, (s) => s.size, at, issues).map(([size, s]) => [size, licensePrices(s)]));
}

/** `[{license, price, note}]` → `{non_license: Map<price, note>, license: Map<price, note>}` (empty side dropped). */
function manualPrices(list: readonly ManualPrice[] | undefined, unit: string, issues: RuleIssue[]) {
  if (!list?.length) return undefined;
  const at = { unit, listPath: 'price.manual_prices', keyField: 'price', code: DUPLICATE_LIST_KEY, label: ([license, price]: [string, number]) => `${license} ${price}` };
  const entries = uniqueKeyed(list, (m): [string, number] => [m.license, m.price], at, issues);
  const side = (license: ManualPrice['license']) => {
    const m = new Map(entries.filter(([, e]) => e.license === license).map(([, e]) => [e.price, e.note]));
    return m.size ? m : undefined;
  };
  return { ...optionalKey('non_license', side('non_license')), ...optionalKey('license', side('license')) };
}

function retailRule({ product: p, unit }: CompileProductType, issues: RuleIssue[]): Obj | undefined {
  if (!p.audited) return { method: 'skip' };
  const price = p.price;
  switch (price?.method) {
    case undefined:
      return undefined;
    case 'fixed':
      return {
        prices: licensePrices(price.prices),
        ...optionalKey('single_item', price.single_item),
        ...optionalKey('title_variants', price.title_variants?.map((t) => ({ keyword: t.keyword, name: t.name, prices: licensePrices(t.prices) }))),
        ...optionalKey('manual_prices', manualPrices(price.manual_prices, unit, issues)),
      };
    case 'variants':
      return { variants: recordOf(price.variants, licensePrices) };
    case 'wreath_age':
      return { method: 'wreath_age', variants: { new: licensePrices(price.variants.new), old: licensePrices(price.variants.old) } };
    case 'nesting':
      return { method: 'nesting', allowed: { non_license: [...price.allowed.non_license], license: compileAmount(price.allowed.license) } };
    case 'peer_mode':
      return { method: 'mode', ...optionalKey('fixed_by_pack_size', sizeMap(price.fixed_by_pack_size, unit, 'price.fixed_by_pack_size', issues)) };
    case 'by_pack_size':
      return { ...optionalKey('by_pack_size', sizeMap(price.by_pack_size, unit, 'price.by_pack_size', issues)) };
    case 'by_variant_keyword':
      return { by_variant_keyword: recordOf(price.by_variant_keyword, licensePrices) };
    case 'pack':
      return { method: 'pack' };
  }
}

/** Old retail_prices.yaml: configurations in product type order, then `title_edge_cases` from shared/title-keywords. */
export function compileRetailPrices(profiles: readonly CompileProductType[], titleKeywords: SharedParams['title-keywords'], issues: RuleIssue[]): Obj {
  const configurations = Object.fromEntries(
    profiles.flatMap((pt) => {
      const rule = retailRule(pt, issues);
      return rule ? [[pt.product.configuration, rule]] : [];
    }),
  );
  const edgeCases = titleKeywords.title_edge_cases?.map((e) => ({ keyword: e.keyword, ...optionalKey('status', e.status), reason: e.reason }));
  return { configurations, ...optionalKey('title_edge_cases', edgeCases) };
}

/** Old bundle_prices.yaml. A list is written when at least one product type has that list (even empty). */
export function compileBundlePrices(profiles: readonly CompileProductType[]): Obj {
  let packs: Obj[] | undefined;
  let bundles: Obj[] | undefined;
  for (const { product: p } of profiles) {
    const price = p.price;
    if (price?.method !== 'pack' && price?.method !== 'peer_mode') continue;
    if (price.packs) {
      (packs ??= []).push(
        ...price.packs.map((e) => ({
          name: e.name,
          configuration: p.configuration,
          ...optionalKey('subtype', e.subtype),
          size: e.size,
          license: compileAmount(e.license),
          non_license: compileAmount(e.non_license),
        })),
      );
    }
    if (price.method === 'pack' && price.card_bouquet_bundles) {
      (bundles ??= []).push(
        ...price.card_bouquet_bundles.map((b) => ({ name: b.name, card: b.card, bouquet: b.bouquet, license: compileAmount(b.license), non_license: compileAmount(b.non_license) })),
      );
    }
  }
  return { ...optionalKey('packs', packs), ...optionalKey('card_bouquet_bundles', bundles) };
}
