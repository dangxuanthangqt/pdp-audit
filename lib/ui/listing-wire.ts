// The product listing as it travels from the server page to the browser table (W2: the page payload). Exact but compact:
// row fields at their default value are left out, label and area come from the item, each rule text is sent once, the
// check time once per product (`rows_checked_at`, the time most of its rows share), thumbnails are derived from the
// images, and scoped rows (`shown_rows`) are sent as item names. A value that differs
// from the derived one (an unusual label, other thumbnails) is sent as is, so decode(encode(x)) always equals x.
// Browser-safe: imports only pure modules.

import { ITEM_AREA, ITEM_LABEL } from '@/lib/domain/check-items';
import { thumb } from '@/lib/domain/shopify-thumb';
import type { ProductRow, ProductView } from '@/lib/views/types';

type OptionalRowField = Exclude<keyof ProductRow, 'item' | 'status' | 'rule_text'>;
/** A row on the wire: `rule` indexes `rule_texts`; any other field is present only when it is not its default. */
export type WireRow = Pick<ProductRow, 'item' | 'status'> & { rule: number } & Partial<Pick<ProductRow, OptionalRowField>>;
export type WireProduct = Omit<ProductView, 'thumbs' | 'rows' | 'shown_rows'> & {
  thumbs?: string[]; rows: WireRow[]; shown?: string[];
  /** `checked_at` of every row that does not carry its own. */
  rows_checked_at?: string;
};
export interface ListingWire {
  rule_texts: string[];
  products: WireProduct[];
}

/** Values a row field takes when there is nothing to say (what the read model writes for an unchecked, unreviewed row). */
const DEFAULTS: { [K in Exclude<OptionalRowField, 'label' | 'area' | 'detail_deferred' | 'checked_at'>]: ProductRow[K] } = {
  reason: '', site_value: '', basis: [], detail: {}, review_status: '', note: '', status_at_review: null,
  changed_since_review: false, rule_wrong: false, fixed_but_failing: false, review_updated_at: null,
};
const DEFAULT_KEYS = Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[];

const isDefault = (key: keyof typeof DEFAULTS, value: unknown): boolean => {
  const d = DEFAULTS[key];
  if (Array.isArray(d)) return Array.isArray(value) && value.length === 0;
  if (d !== null && typeof d === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0;
  return value === d;
};
const sameList = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);

/** The check time most rows of a product share (first one on a tie), or null when none was checked. */
function commonCheckedAt(rows: readonly ProductRow[]): string | null {
  const n = new Map<string, number>();
  for (const r of rows) if (r.checked_at !== null) n.set(r.checked_at, (n.get(r.checked_at) ?? 0) + 1);
  let best: string | null = null;
  for (const [at, c] of n) if (best === null || c > n.get(best)!) best = at;
  return best;
}

export function encodeListing(products: readonly ProductView[]): ListingWire {
  const ruleTexts: string[] = [];
  const ruleIndex = new Map<string, number>();
  const ruleOf = (text: string): number => {
    let i = ruleIndex.get(text);
    if (i === undefined) ruleIndex.set(text, (i = ruleTexts.push(text) - 1));
    return i;
  };
  const encodeRow = (r: ProductRow, checkedAt: string | null): WireRow => {
    const out: WireRow = { item: r.item, status: r.status, rule: ruleOf(r.rule_text) };
    if (r.checked_at !== checkedAt) out.checked_at = r.checked_at;
    if (r.label !== ITEM_LABEL[r.item as keyof typeof ITEM_LABEL]) out.label = r.label;
    if (r.area !== ITEM_AREA[r.item as keyof typeof ITEM_AREA]) out.area = r.area;
    for (const k of DEFAULT_KEYS) if (!isDefault(k, r[k])) (out as Record<string, unknown>)[k] = r[k];
    if (r.detail_deferred !== undefined) out.detail_deferred = r.detail_deferred;
    return out;
  };
  return {
    rule_texts: ruleTexts,
    products: products.map(({ thumbs, rows, shown_rows, ...rest }) => {
      const checkedAt = commonCheckedAt(rows);
      return {
        ...rest,
        ...(sameList(thumbs, rest.images.map((u) => thumb(u))) ? {} : { thumbs }),
        ...(checkedAt === null ? {} : { rows_checked_at: checkedAt }),
        rows: rows.map((r) => encodeRow(r, checkedAt)),
        ...(shown_rows ? { shown: shown_rows.map((r) => r.item) } : {}),
      };
    }),
  };
}

export function decodeListing(wire: ListingWire): ProductView[] {
  return wire.products.map(({ thumbs, rows: wireRows, shown, rows_checked_at: checkedAt = null, ...rest }) => {
    const rows = wireRows.map(({ item, status, rule, ...given }): ProductRow => ({
      item, label: ITEM_LABEL[item as keyof typeof ITEM_LABEL], area: ITEM_AREA[item as keyof typeof ITEM_AREA], status,
      ...DEFAULTS, basis: [], detail: {}, checked_at: checkedAt, rule_text: wire.rule_texts[rule] ?? '', ...given,
    }));
    const byItem = new Map(rows.map((r) => [r.item, r]));
    const view: ProductView = { ...rest, thumbs: thumbs ?? rest.images.map((u) => thumb(u)), rows };
    if (shown) view.shown_rows = shown.map((item) => byItem.get(item)).filter((r) => r !== undefined);
    return view;
  });
}
