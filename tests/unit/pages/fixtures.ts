// TEST DATA ONLY. Read-model DTOs for the page tests, assembled from the Python golden fixtures (real check results, titles,
// images and Odoo records of 111 products) and validated against the Zod contract in lib/views/types.ts. Anything the golden
// data does not carry (reviews, Done, counts of collections) is the contract's neutral default or an obvious round number.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { SEVERITY, type CheckStatus } from '@/lib/checks/model';
import { ITEM_AREA, ITEM_LABEL, type CheckItem } from '@/lib/domain/check-items';
import type { RuleLinkMap } from '@/lib/rules/locate/rule-links-for-rows';
import { CollectionView, Dashboard, ProductDetail, ProductRow, ProductView, SeasonView, type Dashboard as DashboardDto } from '@/lib/views/types';

const GOLDEN = path.resolve(process.cwd(), 'tests/fixtures/golden');
const lines = (file: string): Record<string, unknown>[] =>
  readFileSync(path.join(GOLDEN, file), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Record<string, unknown>);

interface GoldenCheck { handle: string; check_item: string; status: CheckStatus; reason: string; site_value: string; rule_text: string; basis: string; detail: string }
interface GoldenProduct { handle: string; sku: string; odoo: Record<string, unknown> | null; product: { title: string; price: number; available: number; image_urls: string[]; flash_sale: number | null; description_text: string | null; cover_text: string | null; inside_text: string | null } }

const money = (n: number): string => '$' + (Number.isInteger(n) ? String(n) : n.toFixed(2));
const worstOf = (rows: readonly { status: CheckStatus }[]): CheckStatus => SEVERITY.find((s) => rows.some((r) => r.status === s)) ?? 'PASS';

let cache: { checks: Map<string, GoldenCheck[]>; products: GoldenProduct[] } | null = null;
function golden() {
  if (cache) return cache;
  const checks = new Map<string, GoldenCheck[]>();
  for (const c of lines('check-results-sample.jsonl') as unknown as GoldenCheck[]) checks.set(c.handle, [...(checks.get(c.handle) ?? []), c]);
  cache = { checks, products: lines('product-inputs-sample.jsonl') as unknown as GoldenProduct[] };
  return cache;
}

export function row(c: GoldenCheck, over: Partial<ProductRow> = {}): ProductRow {
  return ProductRow.parse({
    item: c.check_item, label: ITEM_LABEL[c.check_item as CheckItem], area: ITEM_AREA[c.check_item as CheckItem], status: c.status,
    reason: c.reason, site_value: c.site_value, rule_text: c.rule_text, basis: JSON.parse(c.basis) as string[],
    detail: JSON.parse(c.detail) as Record<string, unknown>, checked_at: '2026-11-17T14:21:17', review_status: '', note: '',
    status_at_review: null, changed_since_review: false, rule_wrong: false, fixed_but_failing: false, review_updated_at: null, ...over,
  });
}

/** `count` products from the golden set; past 111 the handles are suffixed (`-2`, `-3`) so ids stay unique. */
export function goldenProducts(count = 111): ProductView[] {
  const { checks, products } = golden();
  return Array.from({ length: count }, (_, i) => {
    const g = products[i % products.length]!;
    const lap = Math.floor(i / products.length);
    const handle = lap ? `${g.handle}-${lap + 1}` : g.handle;
    const rows = (checks.get(g.handle) ?? []).map((c) => row(c));
    return ProductView.parse({
      handle, sku: g.sku, key: g.sku ? (lap ? `${g.sku}-${lap + 1}` : g.sku) : handle, title: g.product.title, url: `https://www.lovepop.com/products/${handle}`,
      images: g.product.image_urls, thumbs: g.product.image_urls.slice(0, 5), configuration: String(g.odoo?.product_configuration ?? ''),
      license: String(g.odoo?.license_name ?? ''), price: money(g.product.price), compare_at: '', available: g.product.available === 1,
      flash_sale: g.product.flash_sale === null ? null : g.product.flash_sale === 1, description_text: g.product.description_text ?? '',
      cover: g.product.cover_text ?? '', inside: g.product.inside_text ?? '', membership: null, membership_note: null, rows,
      worst: worstOf(rows), done: null, reopened: null, shown_rows: rows,
    });
  });
}

/** What `loadCollection` returns: the read model plus the rule links of its rows (none unless a test gives some). */
export function collectionView(products: ProductView[], over: Record<string, unknown> = {}, ruleLinks: RuleLinkMap = {}) {
  return { ...CollectionView.parse({
    kind: 'collection', base_url: '/collections/holiday-card-packs', handle: 'holiday-card-packs', title: 'Holiday Card Packs',
    url: 'https://www.lovepop.com/collections/holiday-card-packs', scanned: true, last_scanned_at: '2026-11-17T14:21:17', constructor_id: 'holiday-card-packs',
    grid_count: products.length, shopify_count: products.length, grid_error: null, children: [], children_source: null,
    total: products.length, done: 0, with_issues: products.filter((p) => p.worst !== 'PASS').length, shown_count: products.length, products, page: 1, pages: 1,
    configs: [...new Set(products.map((p) => p.configuration))].sort(), all_pass_keys: products.filter((p) => p.worst === 'PASS' || p.worst === 'SKIPPED').map((p) => p.key),
    grid_only: 0, shopify_only: 0, ...over,
  }), ruleLinks };
}

/** What `loadProduct` returns: the read model plus the rule links of its rows (none unless a test gives some). */
export function productDetail(handle?: string, ruleLinks: RuleLinkMap = {}) {
  const p = goldenProducts(111).find((x) => !handle || x.handle === handle)!;
  const g = golden().products.find((x) => x.handle === p.handle)!;
  return { ...ProductDetail.parse({ ...p, odoo: g.odoo, collections: [{ handle: 'holiday-card-packs', title: 'Holiday Card Packs' }] }), ruleLinks };
}

const summary = (occasion: string, slug: string, products: ProductView[]) => ({
  occasion, slug,
  collections: [{ handle: 'holiday-card-packs', title: 'Holiday Card Packs', loaded: true, scanned: true, stale: false, products: products.length, fail: 3, manual: 2, done: 1, last_scanned_at: '2026-11-17T14:21:17' }],
  pdps: products.length, fail: 3, done: 1, not_loaded: 0, stale: 0, part_b: 2, part_b_handles: ['a', 'b'], not_on_site: [],
});

export function seasonView(products: ProductView[]) {
  return SeasonView.parse({
    kind: 'season', base_url: '/season/christmas', handle: 'christmas', slug: 'christmas', title: 'Christmas', season: summary('Christmas', 'christmas', products),
    scanned: true, last_checked_at: '2026-11-17T14:21:17', keywords: ['christmas', 'xmas', 'holiday'], total: products.length, done: 0, with_issues: 1,
    shown_count: products.length, products, page: 1, pages: 1, configs: [], all_pass_keys: [], grid_only: 0, shopify_only: 0,
  });
}

export function dashboard(products: ProductView[]): DashboardDto {
  const failing = products.filter((p) => p.rows.some((r) => r.status === 'FAIL')).length;
  return Dashboard.parse({
    tiles: { audited: products.length, fail: failing, manual: 4, no_reference: 2, pending_images: 5, needs_fix: 1, done: 0 },
    collections: [
      { handle: 'holiday-card-packs', title: 'Holiday Card Packs', url: 'https://www.lovepop.com/collections/holiday-card-packs', products: products.length, scanned: true, last_scanned_at: '2026-11-17T14:21:17', on_site: true, via: null, fail: failing, manual: 4, pending: 5, done: 2 },
      { handle: 'never-scanned', title: 'Never Scanned', url: 'https://www.lovepop.com/collections/never-scanned', products: null, scanned: false, last_scanned_at: '', on_site: true, via: [['holiday-card-packs', 'Packs']] },
    ],
    missing_refs: [{ area: 'price', what: 'No reference price for Plushpop Card · wreath', count: 3, prices: '$30, $35', examples: [{ sku: 'LP1', handle: 'a-wreath', title: 'A Wreath' }, { sku: null, handle: 'b-wreath', title: null }] }],
    collections_total: 577, collections_on_site: 120, show_all: false, links_known: true, site_links_refreshed_at: '2026-11-17T09:00:00', site_links_error: null,
    status: { catalog_refreshed_at: '2026-11-17T09:00:00', catalog_age: '1 day', catalog_count: '1,240', odoo_source: 'odoo-export.xlsx', odoo_source_date: '2026-11-11T10:00:00', collections_refreshed_at: '2026-11-17T09:00:00', rules: [{ name: 'retail_prices.yaml', modified: '2026-11-27T12:00:00' }] },
    seasons: {
      rows: [{ u: { occasion: 'Christmas', name: 'Christmas Day', start: '2026-12-25', end: '2026-12-25', source: 'fixed date (12-25)', days_until: 25, other_sources: '' }, s: summary('Christmas', 'christmas', products), date_label: 'Fri 25 Dec 2026', when: 'in 25 days', label: 'Christmas' }],
      undated: ['Diwali'], lookahead: 90, fetched_at: '2026-11-17T09:00:00', errors: [], web_sources: ['Google (United States)'],
    },
    reopened: [{ key: 'LP1', handle: 'a-wreath', title: 'A Wreath', reopened_at: '2026-11-18T10:00:00', reopen_diff: ['price $19 → $24'] }],
    health: { clean: products.length - failing, fail: failing, manual_only: 0, noref_only: 0 },
    reviews: { ok: 0, fixed: 0, needs_fix: 1 },
  });
}
