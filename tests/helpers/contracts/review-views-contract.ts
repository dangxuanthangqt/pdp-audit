// API the ported web / image tests expect from phase 06 (lib/signoff/**, lib/views/**, lib/export/**) and
// phase 09 (lib/image-check/**). Python `signoff.py`, `views.py`, `export.py`, `checks/image_desc.py`.

import type { DbHandle } from '@/lib/db/client';
import type { FetchLike, NotifyFn, SleepFn } from '@/lib/domain/injectables';
import type { CheckProduct, ProductRecord } from '@/lib/domain/product';
import type { HolidayProvider, IsoDate } from '@/lib/domain/season';
import type { SeasonsFile } from '@/lib/rules/schemas-config';
import type { CollectionView, Dashboard, Filters, ProductRow, ProductView, SeasonView, Signoff } from '@/lib/views/types';

/** signoff.snapshot(prod). */
export interface Snapshot {
  site: Record<string, unknown>;
  odoo: Record<string, unknown>;
}
export interface SnapshotModule {
  snapshot(prod: CheckProduct): Snapshot;
}
export interface DiffModule {
  /** signoff.diff(old, new): "price $19 → $24", "2 images replaced", "Odoo recipient: … → …". */
  diff(old: Snapshot, next: Snapshot): string[];
}
export interface DoneModule {
  markDone(db: DbHandle, prod: ProductRecord, note?: string | null): void;
  undoDone(db: DbHandle, key: string): void;
  isDone(db: DbHandle, key: string): boolean;
  signoffMap(db: DbHandle, keys?: string[]): Record<string, Signoff>;
}

/** A `reviews` row. */
export interface ReviewRow {
  product_key: string;
  check_item: string;
  review_status: string | null;
  note: string | null;
  status_at_review: string | null;
  updated_at: string | null;
}
export interface ReviewsModule {
  /** signoff.set_review: an omitted field is left unchanged (Python `...`); null clears it. Unknown status throws. */
  setReview(db: DbHandle, key: string, item: string, change: {
    reviewStatus?: string | null; note?: string | null; autoStatus?: string | null;
  }): { review_status: string | null; note: string | null };
  reviewMap(db: DbHandle, key: string): Record<string, ReviewRow>;
}

export interface ProductViewModule {
  productRows(db: DbHandle, prod: ProductRecord, collection?: string | null, season?: string | null): ProductRow[];
  collectionProducts(db: DbHandle, handle: string): ProductView[];
}
export interface FiltersModule {
  DEFAULT_FILTERS: Filters;
  /** views.Filters.from_query: unknown values fall back to the defaults. */
  filtersFromQuery(query: Record<string, string | undefined>): Filters;
  /** views.Filters.query(): url-encoded, defaults left out. */
  filtersToQuery(f: Filters, override?: Partial<Filters>): string;
}
export interface CollectionViewModule {
  collectionView(db: DbHandle, handle: string, f: Filters): CollectionView;
}
export interface SeasonViewModule {
  seasonView(db: DbHandle, occasion: string, f: Filters, cfg: SeasonsFile): SeasonView;
}
export interface DashboardModule {
  dashboard(db: DbHandle, opts?: { today?: IsoDate; providers?: HolidayProvider[]; showAll?: boolean }): Promise<Dashboard>;
}
export interface ImageRowModule {
  /** views.image_pending_handles: handles whose image check is missing or out of date. */
  imagePendingHandles(db: DbHandle, handles: Iterable<string>): Set<string>;
}
export interface ExportModule {
  /** export.build_workbook(conn, [(handle, filters or None)]) → xlsx bytes. */
  buildWorkbook(db: DbHandle, collections: [handle: string, filters: Filters | null][]): Promise<Buffer>;
}

/** The six image check keys and their labels (image_desc.CHECK_KEYS / CHECK_LABELS). */
export interface ImageResultsSchemaModule {
  CHECK_KEYS: readonly string[];
  CHECK_LABELS: Readonly<Record<string, string>>;
}
export interface ImageFingerprintModule {
  contentFingerprint(prod: CheckProduct): string;
}
export type ImageSkipCounts = { done: number; configuration: number; already_checked: number; no_images: number };
export interface ImageSelectOptions {
  recheck?: boolean;
  limit?: number | null;
  handles?: string[];
  noSentiment?: boolean;
  onlySentiment?: boolean;
}
export interface ImageSelectModule {
  selectProducts(db: DbHandle, collection: string, opts?: ImageSelectOptions): [ProductRecord[], ImageSkipCounts];
}
/** manifest.json as Python writes it (keys kept), plus manifest_path / skipped. */
export type ImageManifest = Record<string, unknown> & { products: Record<string, unknown>[]; manifest_path: string };
export interface ImageManifestModule {
  /** image_desc.batch_dir(collection) under `batchRoot` (Python BATCH_ROOT). */
  batchDir(collection: string, batchRoot?: string): string;
  /** image_desc.build_batch; `fetch` replaces the httpx transport, `batchRoot` the monkeypatched BATCH_ROOT. */
  buildBatch(db: DbHandle, collection: string, opts?: ImageSelectOptions & {
    width?: number; fetch?: FetchLike; sleep?: SleepFn; batchRoot?: string; progress?: NotifyFn;
  }): Promise<ImageManifest>;
  /** image_desc._sized: set the Shopify CDN `width=` parameter. */
  sized(url: string, width?: number): string;
}
export interface ImageImportModule {
  /** image_desc.import_results: validate the whole file, store nothing on any problem (ImportProblem lists all). */
  importResults(db: DbHandle, file: string, opts?: { modelNote?: string | null }): Promise<{ counts: Record<'PASS' | 'FAIL' | 'MANUAL', number> } & Record<string, unknown>>;
  ImportProblem: new (message: string) => Error;
}
export interface ImageStatusModule {
  needsCheck(db: DbHandle, prod: ProductRecord): boolean;
}
