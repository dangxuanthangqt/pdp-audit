import { desc, eq, inArray } from 'drizzle-orm';
import { getDb } from '@/lib/db/client';
import { collections, products } from '@/lib/db/schema/catalog';
import { reviews } from '@/lib/db/schema/review';
import { loadSeasonsConfig } from '@/lib/rules/rule-sets';
import { guarded, ok, type Loaded } from '@/components/features/shared/load-result';
import { slug as seasonSlug } from '@/lib/season/seasons';

export interface RuleWrongItem {
  key: string;
  item: string;
  note: string;
  reviewStatus: string | null;
  updatedAt: string | null;
  /** Set when the product key resolves to a stored product (SKU or handle). */
  handle: string | null;
  title: string | null;
}

export interface ReportsData {
  collections: { handle: string; title: string }[];
  seasons: { slug: string; occasion: string }[];
  ruleWrong: RuleWrongItem[];
}

/**
 * Report form options and the "Quy tắc sai" list. Plain reads of `collections`, `reviews`/`products` and the seasons config
 * (no read model). A seasons file with errors leaves the season list empty; /rules and the banner say why.
 */
export async function loadReports(): Promise<Loaded<ReportsData>> {
  return guarded(async () => {
    const db = getDb();
    const cols = db.select({ handle: collections.handle, title: collections.title }).from(collections).orderBy(collections.title).all();
    const flagged = db.select().from(reviews).where(eq(reviews.ruleWrong, true)).orderBy(desc(reviews.updatedAt)).all();
    const keys = [...new Set(flagged.map((r) => r.productKey))];
    const known = keys.length
      ? db.select({ handle: products.handle, sku: products.sku, title: products.title }).from(products).where(inArray(products.sku, keys)).all()
          .concat(db.select({ handle: products.handle, sku: products.sku, title: products.title }).from(products).where(inArray(products.handle, keys)).all())
      : [];
    const byKey = new Map<string, { handle: string; title: string | null }>();
    for (const p of known) {
      if (p.sku) byKey.set(p.sku, p);
      if (!byKey.has(p.handle)) byKey.set(p.handle, p);
    }
    let seasons: ReportsData['seasons'] = [];
    try {
      seasons = Object.keys(loadSeasonsConfig().occasions).map((occasion) => ({ slug: seasonSlug(occasion), occasion }));
    } catch {
      // the seasons rule unit is missing or blocked: shown by RuleProblemNotice; the report form just has no season choice
    }
    return ok({
      collections: cols.map((c) => ({ handle: c.handle, title: c.title ?? c.handle })),
      seasons,
      ruleWrong: flagged.map((r) => ({
        key: r.productKey, item: r.checkItem, note: r.note ?? '', reviewStatus: r.reviewStatus, updatedAt: r.updatedAt,
        handle: byKey.get(r.productKey)?.handle ?? null, title: byKey.get(r.productKey)?.title ?? null,
      })),
    });
  });
}
