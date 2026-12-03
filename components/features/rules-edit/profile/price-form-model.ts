// The price part of the product type form, as data. One box per field (not per method): changing the method only changes
// which boxes `priceToValue` reads, so what was typed for another method waits and comes back when the method does
// (`packs` is shared by peer_mode and pack on purpose). Every list row has a row id; maps (`variants`, `by_variant_keyword`)
// are rows too, so a key can be typed in without losing the row.

import type { ManualPrice, PriceMethod, ProductTypePrice } from '@/lib/rules/standard/schemas-product-type-price';
import { numberText, readNumber } from './form-text-number';
import {
  decisionToForm, emptyDecision, emptyPair, emptyToken, pairToForm, pairToValue, rowsOf, tokenToForm, tokenToValue, withDecision,
  type DecisionForm, type PairForm, type Row, type TokenForm,
} from './form-primitives';

export interface TextRow extends Row {
  text: string;
  /** A word of a word list that has a decision (`{value, decision}`); undefined for a plain word. Only kept, never added or shown by the form. */
  decision?: DecisionForm;
  /** The word the decision is about (the text the row came with): the decision goes out only while the row still says it. */
  decisionFor?: string;
}
export interface TitleVariantForm extends Row {
  keyword: string;
  name: string;
  prices: PairForm;
  decision: DecisionForm;
}
export interface ManualForm extends Row {
  license: string;
  price: string;
  note: string;
  decision: DecisionForm;
}
export interface MapRow extends Row {
  key: string;
  prices: PairForm;
}
/** `pair.decision` is the entry's own decision (an entry and its prices are one flat object in the rules). */
export interface SizedForm extends Row {
  size: string;
  pair: PairForm;
}
export interface PackForm extends Row {
  name: string;
  subtype: string;
  size: string;
  pair: PairForm;
}
export interface BundleForm extends Row {
  name: string;
  card: string;
  bouquet: string;
  pair: PairForm;
}

export interface PriceForm {
  /** '' = the profile has no price rule. */
  method: PriceMethod | '';
  decision: DecisionForm;
  fixed: PairForm;
  singleItem: 'unset' | 'yes' | 'no';
  titleVariants: TitleVariantForm[];
  manualPrices: ManualForm[];
  variants: MapRow[];
  wreathNew: PairForm;
  wreathOld: PairForm;
  nestingAllowed: TextRow[];
  nestingLicense: TokenForm;
  nestingDecision: DecisionForm;
  fixedBySize: SizedForm[];
  packs: PackForm[];
  bySize: SizedForm[];
  byKeyword: MapRow[];
  bundles: BundleForm[];
}

export const emptyPrice = (): PriceForm => ({
  method: '', decision: emptyDecision(), fixed: emptyPair(), singleItem: 'unset', titleVariants: [], manualPrices: [], variants: [],
  wreathNew: emptyPair(), wreathOld: emptyPair(), nestingAllowed: [], nestingLicense: emptyToken(), nestingDecision: emptyDecision(),
  fixedBySize: [], packs: [], bySize: [], byKeyword: [], bundles: [],
});

type Entries<V> = Record<string, V>;
const mapRows = (map: Entries<Parameters<typeof pairToForm>[0]> | undefined): (MapRow)[] =>
  rowsOf(Object.entries(map ?? {}), ([key, prices]) => ({ key, prices: pairToForm(prices) }));
const sizedRows = (list: readonly { size: number; non_license?: unknown; license?: unknown; decision?: Parameters<typeof decisionToForm>[0] }[] | undefined): SizedForm[] =>
  rowsOf(list, (e) => ({ size: numberText(e.size), pair: pairToForm(e as Parameters<typeof pairToForm>[0]) }));
const packRows = (list: Extract<ProductTypePrice, { method: 'pack' }>['packs']): PackForm[] =>
  rowsOf(list, (p) => ({ name: p.name, subtype: p.subtype ?? '', size: numberText(p.size), pair: pairToForm(p) }));

export function priceToForm(price: ProductTypePrice | undefined): PriceForm {
  const f = emptyPrice();
  if (!price) return f;
  f.method = price.method;
  f.decision = decisionToForm(price.decision);
  switch (price.method) {
    case 'fixed':
      f.fixed = pairToForm(price.prices);
      f.singleItem = price.single_item === undefined ? 'unset' : price.single_item ? 'yes' : 'no';
      f.titleVariants = rowsOf(price.title_variants, (v) => ({ keyword: v.keyword, name: v.name, prices: pairToForm(v.prices), decision: decisionToForm(v.decision) }));
      f.manualPrices = rowsOf(price.manual_prices, (m) => ({ license: m.license, price: numberText(m.price), note: m.note, decision: decisionToForm(m.decision) }));
      break;
    case 'variants':
      f.variants = mapRows(price.variants);
      break;
    case 'wreath_age':
      f.wreathNew = pairToForm(price.variants.new);
      f.wreathOld = pairToForm(price.variants.old);
      break;
    case 'nesting':
      f.nestingAllowed = rowsOf(price.allowed.non_license, (n) => ({ text: numberText(n) }));
      f.nestingLicense = tokenToForm(price.allowed.license);
      f.nestingDecision = decisionToForm(price.allowed.decision);
      break;
    case 'peer_mode':
      f.fixedBySize = sizedRows(price.fixed_by_pack_size);
      f.packs = packRows(price.packs);
      break;
    case 'by_pack_size':
      f.bySize = sizedRows(price.by_pack_size);
      break;
    case 'by_variant_keyword':
      f.byKeyword = mapRows(price.by_variant_keyword);
      break;
    case 'pack':
      f.packs = packRows(price.packs);
      f.bundles = rowsOf(price.card_bouquet_bundles, (b) => ({ name: b.name, card: b.card, bouquet: b.bouquet, pair: pairToForm(b) }));
      break;
  }
  return f;
}

const optionalList = <T>(items: T[]): { list?: T[] } => (items.length ? { list: items } : {});
const mapValue = (rows: readonly MapRow[]) => Object.fromEntries(rows.map((r) => [r.key, pairToValue(r.prices)]));
const sizedValue = (rows: readonly SizedForm[]) => rows.map((r) => ({ size: readNumber(r.size), ...pairToValue(r.pair) }));
const packValue = (rows: readonly PackForm[]) =>
  rows.map((p) => ({ name: p.name, ...(p.subtype !== '' && { subtype: p.subtype }), size: readNumber(p.size), ...pairToValue(p.pair) }));

/** The `price` value of the form, or undefined for "no price rule". Only the boxes of the chosen method are read. */
export function priceToValue(f: PriceForm): Record<string, unknown> | undefined {
  if (f.method === '') return undefined;
  const base = { method: f.method, ...withDecision(f.decision) };
  switch (f.method) {
    case 'fixed': {
      const variants = optionalList(f.titleVariants.map((v) => ({ keyword: v.keyword, name: v.name, prices: pairToValue(v.prices), ...withDecision(v.decision) })));
      const manual = optionalList(f.manualPrices.map((m) => ({ license: m.license as ManualPrice['license'], price: readNumber(m.price), note: m.note, ...withDecision(m.decision) })));
      return {
        ...base, prices: pairToValue(f.fixed), ...(f.singleItem !== 'unset' && { single_item: f.singleItem === 'yes' }),
        ...(variants.list && { title_variants: variants.list }), ...(manual.list && { manual_prices: manual.list }),
      };
    }
    case 'variants':
      return { ...base, variants: mapValue(f.variants) };
    case 'wreath_age':
      return { ...base, variants: { new: pairToValue(f.wreathNew), old: pairToValue(f.wreathOld) } };
    case 'nesting': {
      const license = tokenToValue(f.nestingLicense);
      return { ...base, allowed: { non_license: f.nestingAllowed.map((n) => readNumber(n.text)), ...(license !== undefined && { license }), ...withDecision(f.nestingDecision) } };
    }
    case 'peer_mode':
      return { ...base, ...(f.fixedBySize.length && { fixed_by_pack_size: sizedValue(f.fixedBySize) }), ...(f.packs.length && { packs: packValue(f.packs) }) };
    case 'by_pack_size':
      return { ...base, by_pack_size: sizedValue(f.bySize) };
    case 'by_variant_keyword':
      return { ...base, by_variant_keyword: mapValue(f.byKeyword) };
    case 'pack':
      return {
        ...base, ...(f.packs.length && { packs: packValue(f.packs) }),
        ...(f.bundles.length && { card_bouquet_bundles: f.bundles.map((b) => ({ name: b.name, card: b.card, bouquet: b.bouquet, ...pairToValue(b.pair) })) }),
      };
  }
}

/** The keys of a map used by more than one row: JSON holds one value per key, so such a map cannot even be sent. */
export function repeatedKeys(rows: readonly MapRow[]): ReadonlySet<string> {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const r of rows) (seen.has(r.key) ? repeated : seen).add(r.key);
  return repeated;
}

/** A map of the chosen method has a repeated key. */
export const hasRepeatedKeys = (f: PriceForm): boolean =>
  (f.method === 'variants' && repeatedKeys(f.variants).size > 0) || (f.method === 'by_variant_keyword' && repeatedKeys(f.byKeyword).size > 0);
