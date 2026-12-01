// The `price` part of one product type as tables of rows (plan 261201-1055 phase 07), whatever the price method:
// every row has its rule path (history grammar, keyedIssuePath: a pack is `price.packs[size=3]`), its two license
// prices as cells, its decision and the issues under its path. A price nobody gives is a label KEY, never a sentence:
// `not-sold` (no such version) or `unknown` (not confirmed yet); the UI words them. Rule values stay as written.

import type { Decision } from '@/lib/rules/decision-schema';
import { keyedIssuePath } from '@/lib/rules/history/keyed-issue-path';
import { NOT_SOLD, UNKNOWN_PRICE, type AmountToken, type PriceToken } from '@/lib/rules/standard/price-token';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';
import type { LicensePrices, PriceMethod, SizedPrices } from '@/lib/rules/standard/schemas-product-type-price';
import type { IssuePlacer, IssueView } from './rule-issue-view';

/** The label key of a price nobody gives (an empty price): the UI words it. */
export type NullPriceLabelKey = typeof NOT_SOLD | typeof UNKNOWN_PRICE;

export type PriceCell =
  | { kind: 'amount'; value: number }
  | { kind: 'old-new'; old: number; new: number }
  | { kind: 'amounts'; values: number[] }
  | { kind: 'null'; labelKey: NullPriceLabelKey };

export interface PriceRowView {
  /** Rule path of the row: its issues and history changes are at or under it. */
  path: string;
  /** The row's key as written (variant key, pack name, keyword, size); null for the one row of base prices. */
  label: string | null;
  /** The other key fields of the row as written (subtype, size, card, bouquet, keyword). */
  attributes: Readonly<Record<string, string | number>>;
  /** null = the key is absent (the old file had no such price). */
  nonLicense: PriceCell | null;
  license: PriceCell | null;
  decision: Decision | null;
  issues: IssueView[];
}

export const PRICE_TABLE_KINDS = [
  'prices', 'variants', 'wreath_age', 'nesting', 'by_pack_size', 'fixed_by_pack_size', 'by_variant_keyword', 'packs',
  'card_bouquet_bundles', 'title_variants',
] as const;
export type PriceTableKind = (typeof PRICE_TABLE_KINDS)[number];

export interface PriceTableView {
  /** Also the label key of the table. */
  kind: PriceTableKind;
  path: string;
  rows: PriceRowView[];
  /** Issues about the table itself (e.g. UNUSED_PACKS on `price.packs`). */
  issues: IssueView[];
}

export interface ManualPriceView {
  path: string;
  license: 'non_license' | 'license';
  price: number;
  note: string;
  decision: Decision | null;
  issues: IssueView[];
}

export interface PriceView {
  method: PriceMethod;
  path: 'price';
  /** `fixed` only: the price is for one item (a unit count > 1 makes the product an edge case). */
  singleItem: boolean;
  tables: PriceTableView[];
  manualPrices: ManualPriceView[];
  decision: Decision | null;
  /** Issues of the price part not shown in a row or a table. */
  issues: IssueView[];
}

export function priceCell(token: PriceToken | AmountToken | number[] | undefined): PriceCell | null {
  if (token === undefined) return null;
  if (Array.isArray(token)) return { kind: 'amounts', values: [...token] };
  if (token === NOT_SOLD || token === UNKNOWN_PRICE) return { kind: 'null', labelKey: token };
  return typeof token === 'number' ? { kind: 'amount', value: token } : { kind: 'old-new', old: token.old, new: token.new };
}

type Raw = { non_license?: PriceToken | AmountToken | number[]; license?: PriceToken | AmountToken; decision?: Decision };

function row(pt: ProductType, at: readonly PropertyKey[], label: string | null, attributes: Record<string, string | number>, v: Raw, place: IssuePlacer): PriceRowView {
  const path = keyedIssuePath(pt, ['price', ...at]);
  return {
    path, label, attributes, nonLicense: priceCell(v.non_license), license: priceCell(v.license), decision: v.decision ?? null, issues: place.take(path),
  };
}

/** Field of `price` each table shows (the kind names the table; three kinds sit in another field). */
const TABLE_FIELD: Readonly<Record<PriceTableKind, string>> = {
  prices: 'prices', variants: 'variants', wreath_age: 'variants', nesting: 'allowed', by_pack_size: 'by_pack_size',
  fixed_by_pack_size: 'fixed_by_pack_size', by_variant_keyword: 'by_variant_keyword', packs: 'packs',
  card_bouquet_bundles: 'card_bouquet_bundles', title_variants: 'title_variants',
};

const table = (pt: ProductType, kind: PriceTableKind, rows: () => PriceRowView[], place: IssuePlacer): PriceTableView => {
  const built = rows(); // rows first: each takes the issues under its own path, the table keeps the rest
  const path = keyedIssuePath(pt, ['price', TABLE_FIELD[kind]]);
  return { kind, path, rows: built, issues: place.take(path) };
};

const fromMap = (pt: ProductType, kind: 'variants' | 'by_variant_keyword', map: Record<string, LicensePrices>, place: IssuePlacer) =>
  table(pt, kind, () => Object.entries(map).map(([key, v]) => row(pt, [kind, key], key, {}, v, place)), place);

function tablesOf(pt: ProductType, place: IssuePlacer): PriceTableView[] {
  const p = pt.price!;
  const out: PriceTableView[] = [];
  const sized = (kind: 'by_pack_size' | 'fixed_by_pack_size', list: SizedPrices[] | undefined) =>
    list && out.push(table(pt, kind, () => list.map((v, i) => row(pt, [kind, i], String(v.size), { size: v.size }, v, place)), place));
  switch (p.method) {
    case 'fixed':
      out.push(table(pt, 'prices', () => [row(pt, ['prices'], null, {}, p.prices, place)], place));
      if (p.title_variants) out.push(table(pt, 'title_variants', () => p.title_variants!.map((v, i) => row(pt, ['title_variants', i], v.name, { keyword: v.keyword }, { ...v.prices, decision: v.decision ?? v.prices.decision }, place)), place));
      break;
    case 'variants':
    case 'by_variant_keyword':
      out.push(fromMap(pt, p.method, p.method === 'variants' ? p.variants : p.by_variant_keyword, place));
      break;
    case 'wreath_age':
      out.push(table(pt, 'wreath_age', () => (['new', 'old'] as const).map((k) => row(pt, ['variants', k], k, {}, p.variants[k], place)), place));
      break;
    case 'nesting':
      out.push(table(pt, 'nesting', () => [row(pt, ['allowed'], null, {}, p.allowed, place)], place));
      break;
    case 'by_pack_size':
      sized('by_pack_size', p.by_pack_size);
      break;
    case 'peer_mode':
      sized('fixed_by_pack_size', p.fixed_by_pack_size);
      break;
  }
  if ((p.method === 'pack' || p.method === 'peer_mode') && p.packs) {
    out.push(table(pt, 'packs', () => p.packs!.map((v, i) => row(pt, ['packs', i], v.name, { size: v.size, ...(v.subtype ? { subtype: v.subtype } : {}) }, v, place)), place));
  }
  if (p.method === 'pack' && p.card_bouquet_bundles) {
    out.push(table(pt, 'card_bouquet_bundles', () => p.card_bouquet_bundles!.map((v, i) => row(pt, ['card_bouquet_bundles', i], v.name, { card: v.card, bouquet: v.bouquet }, v, place)), place));
  }
  return out;
}

/** The price part of a product type, or null when it has none (not audited). */
export function priceView(pt: ProductType, place: IssuePlacer): PriceView | null {
  const p = pt.price;
  if (!p) return null;
  const tables = tablesOf(pt, place);
  const manualPrices = p.method === 'fixed' ? (p.manual_prices ?? []).map((m, i) => {
    const path = keyedIssuePath(pt, ['price', 'manual_prices', i]);
    return { path, license: m.license, price: m.price, note: m.note, decision: m.decision ?? null, issues: place.take(path) };
  }) : [];
  return {
    method: p.method, path: 'price', singleItem: p.method === 'fixed' && p.single_item === true, tables, manualPrices,
    decision: p.decision ?? null, issues: place.take('price'),
  };
}
