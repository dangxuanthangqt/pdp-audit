// Read-model contract between the read models (phase 06, lib/views/*) and the pages (phase 08). Shapes follow the
// dicts of Python `audit/views.py` / `seasons.py` key for key (snake_case, products keyed by handle, reviews and
// Done by product key = sku || handle). Fields marked NEW are additions of the TS port. Any change: bump
// VIEW_CONTRACT_VERSION and tell the phase-08 owner.

import { z } from 'zod';
import { REVIEW_STATUSES, STATUSES } from '@/lib/checks/model';
import { AREAS, ITEM_LABEL } from '@/lib/domain/check-items';
import { MEMBERSHIPS } from '@/lib/domain/product';
import { JOB_STATUSES } from '@/lib/domain/job-status';

export const VIEW_CONTRACT_VERSION = 2; // 2: additive (SeasonPanel.calendar_stale, ProductRow.detail_deferred)

const Status = z.enum(STATUSES);
const Area = z.enum(Object.keys(AREAS) as [keyof typeof AREAS, ...(keyof typeof AREAS)[]]);
const Item = z.enum(Object.keys(ITEM_LABEL) as [string, ...string[]]);
export const ReviewStatus = z.enum(REVIEW_STATUSES);
const ts = z.string().nullable(); // local naive ISO timestamp (lib/db/time.ts) or null

/** `views.product_rows` item: one check of one product, with its review. */
export const ProductRow = z.object({
  item: Item, label: z.string(), area: Area,
  status: Status, reason: z.string(), site_value: z.string(), rule_text: z.string(),
  basis: z.array(z.string()), detail: z.record(z.string(), z.unknown()), checked_at: ts,
  review_status: z.union([ReviewStatus, z.literal('')]), note: z.string(), status_at_review: z.string().nullable(),
  changed_since_review: z.boolean(),
  rule_wrong: z.boolean(), // NEW: reviewer flagged the rule itself as wrong
  fixed_but_failing: z.boolean(), // NEW: review says FIXED but the latest check still FAILs
  review_updated_at: ts, // NEW: for the product history
  // NEW (W2): listing rows leave the heavy image-check detail out (`detail` is {}); GET /api/products/<handle> has it
  detail_deferred: z.boolean().optional(),
});

/** `signoff.signoff_map` value. */
export const Signoff = z.object({
  sku: z.string(), done_at: ts, note: z.string().nullable(), fingerprint_hash: z.string().nullable(),
  snapshot: z.string().nullable(), reopened_at: ts, reopen_diff: z.array(z.string()), active: z.boolean(),
});

/** `views.product_view`. Prices are display text from money() ("$19", "–"). */
export const ProductView = z.object({
  handle: z.string(), sku: z.string(), key: z.string(), title: z.string(), url: z.string(),
  images: z.array(z.string()), thumbs: z.array(z.string()),
  configuration: z.string(), license: z.string(), price: z.string(), compare_at: z.string(),
  available: z.boolean(), flash_sale: z.boolean().nullable(),
  description_text: z.string(), cover: z.string(), inside: z.string(),
  membership: z.enum(MEMBERSHIPS).nullable(), membership_note: z.string().nullable(),
  rows: z.array(ProductRow), worst: Status,
  done: Signoff.nullable(), reopened: Signoff.nullable(),
  shown_rows: z.array(ProductRow).optional(), // set by the listing when an area / item filter narrows the rows; absent = all `rows`
});

/** Product detail page (NEW page): the view plus the Odoo record and where the product is listed. */
export const ProductDetail = ProductView.extend({
  odoo: z.record(z.string(), z.unknown()).nullable(),
  collections: z.array(z.object({ handle: z.string(), title: z.string() })),
});

/** `views.Filters` (URL query of the collection and season pages). */
export const Filters = z.object({
  issues: z.boolean(), area: z.union([Area, z.literal('')]), item: z.union([Item, z.literal('')]),
  status: z.union([Status, z.literal('')]), review: z.union([ReviewStatus, z.literal('blank'), z.literal('')]),
  q: z.string(), config: z.string(), show_done: z.boolean(),
  listing: z.enum(['grid_only', 'shopify_only', '']), page: z.number().int().positive(),
});

/** `views._listing`: filtering, paging (PAGE_SIZE 100) and counts shared by collection and season pages. */
const Listing = z.object({
  total: z.number().int(), done: z.number().int(), with_issues: z.number().int(), shown_count: z.number().int(),
  products: z.array(ProductView), page: z.number().int(), pages: z.number().int(), configs: z.array(z.string()),
  all_pass_keys: z.array(z.string()), grid_only: z.number().int(), shopify_only: z.number().int(),
});

/** `views._children_view` item: a bubble sub-collection; counts only once it was scanned. */
export const ChildRow = z.object({
  handle: z.string(), label: z.string().nullable(), scanned: z.boolean(),
  products: z.number().int().optional(), fail: z.number().int().optional(), manual: z.number().int().optional(),
  pending: z.number().int().optional(), last_scanned_at: z.string().optional(),
});

export const CollectionView = Listing.extend({
  kind: z.literal('collection'), base_url: z.string(), handle: z.string(), title: z.string(), url: z.string(),
  scanned: z.boolean(), last_scanned_at: ts, constructor_id: z.string().nullable(),
  grid_count: z.number().int().nullable(), shopify_count: z.number().int().nullable(), grid_error: z.string().nullable(),
  children: z.array(ChildRow), children_source: z.enum(['page', 'manual']).nullable(),
});

/** `seasons.season_summary`. */
export const SeasonSummary = z.object({
  occasion: z.string(), slug: z.string(),
  collections: z.array(z.object({
    handle: z.string(), title: z.string(), loaded: z.boolean(), scanned: z.boolean(), stale: z.boolean(),
    products: z.number().int().nullable(), fail: z.number().int(), manual: z.number().int(), done: z.number().int(),
    last_scanned_at: z.string(),
  })),
  pdps: z.number().int(), fail: z.number().int(), done: z.number().int(), not_loaded: z.number().int(),
  stale: z.number().int(), part_b: z.number().int(), part_b_handles: z.array(z.string()), not_on_site: z.array(z.string()),
});

export const SeasonView = Listing.extend({
  kind: z.literal('season'), base_url: z.string(), handle: z.string(), slug: z.string(), title: z.string(),
  season: SeasonSummary, scanned: z.literal(true), last_checked_at: ts, keywords: z.array(z.string()),
});

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** `holidays.Upcoming`. */
export const UpcomingRow = z.object({
  occasion: z.string(), name: z.string(), start: isoDate, end: isoDate, source: z.string(),
  days_until: z.number().int(), other_sources: z.string(),
});

/** `seasons.panel`: dashboard "Priority – upcoming seasons". */
export const SeasonPanel = z.object({
  rows: z.array(z.object({ u: UpcomingRow, s: SeasonSummary, date_label: z.string(), when: z.string(), label: z.string() })),
  undated: z.array(z.string()), lookahead: z.number().int(), fetched_at: ts, errors: z.array(z.string()),
  web_sources: z.array(z.string()),
  // NEW (deviation, decision 2): the page only reads the holiday cache; true when it is stale by Python's rule
  // (never fetched, 7+ days old, a needed year missing), so the page offers the `holidays` job.
  calendar_stale: z.boolean().optional(),
});

/** `views.missing_references` item: NO_REFERENCE results grouped so Vi can send the prices at once. */
export const MissingReference = z.object({
  area: z.string(), what: z.string(), count: z.number().int(), prices: z.string(),
  examples: z.array(z.object({ sku: z.string().nullable(), handle: z.string(), title: z.string().nullable() })),
});

/**
 * `views.data_status`. `rules[].error` (NEW) is set when that rule file is invalid: `"<file>: <key path>: <message>"`,
 * one line per problem (`ruleErrorLines` in lib/rules/load-all-rules.ts). Schemas are strict, so one typo breaks that
 * file's loader; pages must show this error (not crash) and scan/check jobs MUST refuse to run while any rules entry
 * has an `error` (phases 05/06 enforce it by calling `loadAllRules()` before they start).
 */
export const DataStatus = z.object({
  catalog_refreshed_at: ts, catalog_age: z.string().nullable(), catalog_count: z.string().nullable(),
  odoo_source: z.string().nullable(), odoo_source_date: z.string().nullable(), collections_refreshed_at: ts,
  rules: z.array(z.object({ name: z.string(), modified: z.string(), error: z.string().optional() })),
});

export const DashboardCollection = z.object({
  handle: z.string(), title: z.string(), url: z.string(), products: z.number().int().nullable(), scanned: z.boolean(),
  last_scanned_at: z.string(), on_site: z.boolean(), via: z.array(z.tuple([z.string(), z.string().nullable()])).nullable(),
  fail: z.number().int().optional(), manual: z.number().int().optional(), pending: z.number().int().optional(),
  done: z.number().int().optional(),
  /** True when `products` is the count lovepop.com reports for the collection, not a list this app has read. */
  products_reported: z.boolean().optional(),
});

/** `views.dashboard`. */
export const Dashboard = z.object({
  tiles: z.object({
    audited: z.number().int(), fail: z.number().int(), manual: z.number().int(), no_reference: z.number().int(),
    pending_images: z.number().int(), needs_fix: z.number().int(), done: z.number().int(),
  }),
  collections: z.array(DashboardCollection), missing_refs: z.array(MissingReference),
  collections_total: z.number().int(), collections_on_site: z.number().int(), show_all: z.boolean(),
  links_known: z.boolean(), site_links_refreshed_at: ts, site_links_error: z.string().nullable(),
  status: DataStatus, seasons: SeasonPanel,
  reopened: z.array(z.object({ key: z.string(), handle: z.string().nullable(), title: z.string().nullable(), reopened_at: z.string(), reopen_diff: z.array(z.string()) })), // NEW
  /** NEW: audited products in non-overlapping buckets (fail > manual > no reference, else clean; Done = clean). Sum = tiles.audited. */
  health: z.object({ clean: z.number().int(), fail: z.number().int(), manual_only: z.number().int(), noref_only: z.number().int() }),
  /** NEW: review rows per status; needs_fix = tiles.needs_fix. */
  reviews: z.object({ ok: z.number().int(), fixed: z.number().int(), needs_fix: z.number().int() }),
});

/** /mismatches (NEW page): grid-only, Shopify-only, on the site but not in Odoo, duplicate titles. */
export const MismatchGroup = z.object({
  kind: z.enum(['grid_only', 'shopify_only', 'not_in_odoo', 'duplicate_title']), label: z.string(),
  items: z.array(z.object({
    handle: z.string(), sku: z.string().nullable(), title: z.string().nullable(), collections: z.array(z.string()),
    detail: z.string(),
  })),
});

/**
 * A row of the `jobs` table as `GET /api/jobs/:id` returns it (lib/db/schema/jobs.ts), in snake_case with NO key mapping:
 * the route handler returns the column names as they are, and the UI snapshot (lib/ui/job-snapshot.ts) is `Job.pick(...)`
 * of this schema, so there is exactly one wire shape. `progress_current` is always present (db default 0);
 * `progress_total` / `progress_message` / `error` are present but null when unknown. A response without these keys is an
 * API bug and is rejected, not shown as an indeterminate bar. The status list is `JOB_STATUSES` (lib/domain/job-status.ts, kept equal to the db schema's by a test).
 */
export const Job = z.object({
  id: z.number().int(), type: z.string(), status: z.enum(JOB_STATUSES), payload: z.unknown(),
  progress_current: z.number().int(), progress_total: z.number().int().nullable(), progress_message: z.string().nullable(),
  created_at: z.string(), started_at: ts, heartbeat_at: ts, finished_at: ts, error: z.string().nullable(), result: z.unknown(),
});

export type ProductRow = z.infer<typeof ProductRow>;
export type Signoff = z.infer<typeof Signoff>;
export type ProductView = z.infer<typeof ProductView>;
export type ProductDetail = z.infer<typeof ProductDetail>;
export type Filters = z.infer<typeof Filters>;
export type ChildRow = z.infer<typeof ChildRow>;
export type CollectionView = z.infer<typeof CollectionView>;
export type SeasonSummary = z.infer<typeof SeasonSummary>;
export type SeasonView = z.infer<typeof SeasonView>;
export type UpcomingRow = z.infer<typeof UpcomingRow>;
export type SeasonPanel = z.infer<typeof SeasonPanel>;
export type MissingReference = z.infer<typeof MissingReference>;
export type DataStatus = z.infer<typeof DataStatus>;
export type DashboardCollection = z.infer<typeof DashboardCollection>;
export type Dashboard = z.infer<typeof Dashboard>;
export type MismatchGroup = z.infer<typeof MismatchGroup>;
export type Job = z.infer<typeof Job>;
