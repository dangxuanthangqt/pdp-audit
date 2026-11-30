// Excel export (Python `export.build_workbook`, UI_SPEC §3): a Summary sheet plus one sheet per area, one row per
// exported check row. With filters only the products / rows the page shows are exported; a season target exports
// the Part B list of that season page.

import ExcelJS from 'exceljs';
import { eq, isNotNull, sql } from 'drizzle-orm';
import { FAIL, MANUAL, NO_REFERENCE, PENDING } from '@/lib/checks/model';
import type { DbHandle } from '@/lib/db/client';
import { collections } from '@/lib/db/schema';
import { AREAS, type Area } from '@/lib/domain/check-items';
import type { SeasonsConfig } from '@/lib/rules/rule-sets';
import { REVIEW_LABELS } from '@/lib/signoff/reviews';
import { DEFAULT_FILTERS } from '@/lib/views/filters';
import { matchesFilters, scopeRows } from '@/lib/views/listing';
import { collectionProducts } from '@/lib/views/product-view';
import { seasonProducts } from '@/lib/views/season-view';
import type { Filters, ProductView } from '@/lib/views/types';
import { addDataRow, addSheet, COLUMNS, finishSheet, SUMMARY_COLUMNS, SUMMARY_WIDTHS, WIDTHS } from './sheet-style';

export type ExportTarget = [handle: string, filters: Filters | null];
export type SeasonTarget = [occasion: string, filters: Filters | null, cfg: SeasonsConfig];

const ALL_ROWS: Filters = { ...DEFAULT_FILTERS, show_done: true };

interface Source {
  name: string;
  title: string | null;
  lastScannedAt: string | null;
  products: ProductView[];
  filters: Filters;
}

function collectionSource(h: DbHandle, [handle, f]: ExportTarget): Source {
  const col = h.db.select({ title: collections.title, at: collections.lastScannedAt }).from(collections).where(eq(collections.handle, handle)).get();
  return { name: handle, title: col?.title ?? null, lastScannedAt: col?.at ?? null, products: collectionProducts(h, handle), filters: f ?? ALL_ROWS };
}

function seasonSource(h: DbHandle, [occasion, f, cfg]: SeasonTarget): Source {
  const [, products, checked] = seasonProducts(h, occasion, cfg);
  return { name: `season: ${occasion}`, title: `${occasion}: not in any ${occasion} collection`, lastScannedAt: checked, products, filters: f ?? ALL_ROWS };
}

/** `build_workbook(conn, collections, season)` → xlsx bytes. */
export async function buildWorkbook(h: DbHandle, targets: ExportTarget[], season: SeasonTarget | null = null): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const summary = addSheet(wb, 'Summary', SUMMARY_COLUMNS, SUMMARY_WIDTHS);
  const sheets = new Map<Area, ExcelJS.Worksheet>();
  for (const area of Object.keys(AREAS) as Area[]) if (area !== 'season') sheets.set(area, addSheet(wb, AREAS[area], COLUMNS, WIDTHS));
  const sources = targets.map((t) => collectionSource(h, t));
  if (season) sources.push(seasonSource(h, season));
  for (const src of sources) {
    let n = 0;
    for (const p of src.products.filter((x) => matchesFilters(x, src.filters))) {
      for (const r of scopeRows(p.rows, src.filters)) {
        let ws = sheets.get(r.area);
        if (!ws) sheets.set(r.area, (ws = addSheet(wb, AREAS[r.area], COLUMNS, WIDTHS)));
        addDataRow(ws, [src.name, p.sku, p.title, p.url, p.configuration, p.license, r.label, r.site_value, r.rule_text, r.status,
          r.reason, REVIEW_LABELS[r.review_status] ?? r.review_status, r.note, r.checked_at ?? '', p.membership_note ?? ''], r.status);
        n++;
      }
    }
    const count = (st: string) => src.products.filter((p) => !p.done && p.rows.some((r) => r.status === st)).length;
    addDataRow(summary, [src.name, src.title || src.name, src.products.length, src.products.filter((p) => p.done).length,
      count(FAIL), count(MANUAL), count(NO_REFERENCE), count(PENDING), src.lastScannedAt ?? '', n]);
  }
  finishSheet(summary, SUMMARY_COLUMNS.length);
  for (const ws of sheets.values()) finishSheet(ws, COLUMNS.length);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** `scanned_collections(conn)`: every scanned collection, by title (case-insensitive like SQLite NOCASE). */
export function scannedCollections(h: DbHandle): string[] {
  return h.db.select({ handle: collections.handle }).from(collections).where(isNotNull(collections.lastScannedAt))
    .orderBy(sql`${collections.title} COLLATE NOCASE`).all().map((r) => r.handle);
}
