// Upcoming-season priorities (Python `seasons.py`, docs/business-rules/SEASONS.md): which collections belong to an
// occasion (Part A, keyword match on handle / title + their bubbles, only collections active on the site) and the
// season summary of the dashboard panel and the season page.
//
// The keyword regex is built at run time from seasons.yaml (Python seasons.py:28,
// `rf"(?:^|-){re.escape(_words(kw))}s?(?:-|$)"`); its parity with Python is proven by
// tests/unit/season-extra/season-keyword-regex-parity.test.ts.

import { asc, eq, inArray, sql } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { checkResults, collectionChildren, collectionProducts, collections } from '@/lib/db/schema';
import { nowIso } from '@/lib/db/time';
import { casefold } from '@/lib/py-compat/casefold';
import { pyFindall, pySearch } from '@/lib/py-compat/regex-match';
import { pySorted } from '@/lib/py-compat/sorting';
import { pyRegex, pyReEscape } from '@/lib/py-compat/unicode-regex';
import type { SeasonsConfig } from '@/lib/rules/rule-sets';
import type { OccasionConfig } from '@/lib/rules/schemas-config';
import { siteLinksKnown } from '@/lib/scan/site-links';
import type { SeasonSummary } from '@/lib/views/types';
import { buildIndex, partB, type SeasonIndex } from './part-b';

export { dateLabel, whenLabel } from './season-labels';

const WORD = pyRegex('[a-z0-9]+');
/** `_words(text)`: lower-cased ASCII words joined by "-", apostrophes dropped ("Mother’s Day" → "mothers-day"). */
export const words = (text: string | null | undefined): string =>
  (pyFindall(WORD, (text ?? '').toLowerCase().replaceAll('’', '').replaceAll("'", '')) as string[]).join('-');

export const slug = (occasion: string): string => words(occasion);

export function occasionFromSlug(cfg: SeasonsConfig, s: string): string | null {
  return Object.keys(cfg.occasions).find((o) => slug(o) === s) ?? null;
}

/** Source text of the seasons.py:28 keyword regex for one keyword. */
export const keywordPatternSource = (kw: string): string => `(?:^|-)${pyReEscape(words(kw))}s?(?:-|$)`;

/** `_has(text, kw)`: the keyword is a whole word / hyphenated word group of `text` (already `words()`), plural "s" allowed. */
export const hasKeyword = (text: string, kw: string): boolean => pySearch(pyRegex(keywordPatternSource(kw)), text) !== null;

export function matchesCollection(occ: Pick<OccasionConfig, 'keywords' | 'exclude_keywords'>, handle: string, title: string | null): boolean {
  const texts = [words(handle), words(title)];
  if (texts.some((t) => (occ.exclude_keywords ?? []).some((k) => hasKeyword(t, k)))) return false;
  return texts.some((t) => (occ.keywords ?? []).some((k) => hasKeyword(t, k)));
}

/** A `collections` row with the Python column names (sqlite3.Row). */
export interface CollectionRow {
  handle: string; title: string | null; shopify_id: number | null; reported_count: number | null; product_count: number | null;
  constructor_id: string | null; grid_count: number | null; shopify_count: number | null; grid_error: string | null;
  on_site: boolean | null; listed_at: string | null; members_refreshed_at: string | null; last_scanned_at: string | null;
  shopify_updated_at: string | null;
}

const toRow = (c: typeof collections.$inferSelect): CollectionRow => ({
  handle: c.handle, title: c.title, shopify_id: c.shopifyId, reported_count: c.reportedCount, product_count: c.productCount,
  constructor_id: c.constructorId, grid_count: c.gridCount, shopify_count: c.shopifyCount, grid_error: c.gridError,
  on_site: c.onSite, listed_at: c.listedAt, members_refreshed_at: c.membersRefreshedAt, last_scanned_at: c.lastScannedAt,
  shopify_updated_at: c.shopifyUpdatedAt,
});

/**
 * Matching collections active on the site (linked from the home page, Vi 2026-11-20) plus the bubbles of a matched
 * page whatever their name (Vi 2026-11-27). Before the home page links were ever read, every collection counts.
 */
export function seasonalCollections(h: DbHandle, occ: Pick<OccasionConfig, 'keywords' | 'exclude_keywords'>): CollectionRow[] {
  const q = h.db.select().from(collections);
  const rows = (siteLinksKnown(h) ? q.where(eq(collections.onSite, true)) : q).orderBy(sql`${collections.title} COLLATE NOCASE`).all().map(toRow);
  const matched = rows.filter((c) => matchesCollection(occ, c.handle, c.title));
  const names = new Set(matched.map((c) => c.handle));
  const kids = new Set(names.size
    ? h.db.select({ child: collectionChildren.child }).from(collectionChildren).where(inArray(collectionChildren.parent, [...names])).all().map((r) => r.child)
    : []);
  const extra = rows.filter((c) => kids.has(c.handle) && !names.has(c.handle));
  return pySorted([...matched, ...extra], { key: (c) => casefold(c.title || c.handle) });
}

/** Python `c["members_refreshed_at"] or c["last_scanned_at"]` (an empty text falls through, like Python). */
export const membersRefreshed = (c: Pick<CollectionRow, 'members_refreshed_at' | 'last_scanned_at'>): string | null =>
  c.members_refreshed_at || c.last_scanned_at;

/** `is_stale`: the product list was never read, or is older than `maxAgeHours` (local naive timestamps). */
export function isStale(c: Pick<CollectionRow, 'members_refreshed_at' | 'last_scanned_at'>, maxAgeHours: number, now: string): boolean {
  const ts = membersRefreshed(c);
  if (!ts) return true;
  return (Date.parse(`${now}Z`) - Date.parse(`${ts}Z`)) / 1000 > maxAgeHours * 3600;
}

/** handle → statuses of its stored check results. */
export function statusByHandle(h: DbHandle): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const r of h.db.select({ handle: checkResults.handle, status: checkResults.status }).from(checkResults).all()) {
    (out.get(r.handle) ?? out.set(r.handle, new Set()).get(r.handle)!).add(r.status);
  }
  return out;
}

export interface SummaryOptions {
  doneKeys: Set<string>;
  /** handle → product key (sku || handle). */
  skuOf: Record<string, string>;
  statuses?: Map<string, Set<string>>;
  index?: SeasonIndex;
  /** Local naive "now" for staleness (default nowIso()). */
  now?: string;
}

export type { SeasonIndex };

/** `season_summary`: the Part A collections with their counts, and Part B. Done = product key in `doneKeys`. */
export function seasonSummary(h: DbHandle, occasion: string, cfg: SeasonsConfig, opts: SummaryOptions): SeasonSummary {
  const cols = seasonalCollections(h, cfg.occasions[occasion]!);
  const handles = cols.map((c) => c.handle);
  const statuses = opts.statuses ?? statusByHandle(h);
  const maxAge = cfg.membership_max_age_hours ?? 24;
  const now = opts.now ?? nowIso();
  const members = new Map<string, string[]>(handles.map((c) => [c, []]));
  if (handles.length) {
    const rows = h.db.select({ collection: collectionProducts.collection, handle: collectionProducts.handle }).from(collectionProducts)
      .where(inArray(collectionProducts.collection, handles)).orderBy(asc(collectionProducts.position)).all();
    for (const r of rows) members.get(r.collection)!.push(r.handle);
  }
  const keyOf = (ph: string): string | undefined => (Object.hasOwn(opts.skuOf, ph) ? opts.skuOf[ph] : undefined);
  const done = (ph: string): boolean => { const k = keyOf(ph); return k !== undefined && opts.doneKeys.has(k); };
  const has = (ph: string, status: string): boolean => (statuses.get(ph)?.has(status) ?? false) && !done(ph);
  const colRows = cols.map((c) => {
    const hs = members.get(c.handle)!;
    const loaded = membersRefreshed(c) !== null;
    return {
      handle: c.handle, title: c.title || c.handle, loaded, scanned: Boolean(c.last_scanned_at), stale: isStale(c, maxAge, now),
      products: loaded ? hs.length : c.reported_count, fail: hs.filter((x) => has(x, 'FAIL')).length,
      manual: hs.filter((x) => has(x, 'MANUAL')).length, done: hs.filter(done).length, last_scanned_at: c.last_scanned_at || '',
    };
  });
  const unique = new Set([...members.values()].flat());
  const b = partB(h, occasion, handles, opts.index);
  return {
    occasion, slug: slug(occasion), collections: colRows, pdps: unique.size,
    fail: [...unique].filter((x) => has(x, 'FAIL')).length, done: [...unique].filter(done).length,
    not_loaded: colRows.filter((c) => !c.loaded).length, stale: colRows.filter((c) => c.stale).length,
    part_b: b.handles.length, part_b_handles: b.handles, not_on_site: b.notOnSite,
  };
}

export { buildIndex };
