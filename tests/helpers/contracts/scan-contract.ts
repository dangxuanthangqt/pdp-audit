// API the ported data/scan tests expect from phase 05 (lib/scan/**) and phase 04 (save-results). Python
// `audit/data.py`, `audit/db.py` product upserts, `audit/pipeline.py` check_collection/check_products.
// Functions take the DbHandle of lib/db/client.ts (Python `conn`). Dataclass reports are camelCase TS objects.

import type { CheckResult } from '@/lib/checks/model';
import type { DbHandle } from '@/lib/db/client';
import type { NotifyFn } from '@/lib/domain/injectables';
import type { OdooSource } from '@/lib/domain/odoo-product';
import type { Membership, ProductRecord } from '@/lib/domain/product';
import type { NormalizedProduct, ParsedPdp, StorefrontApi } from './fetch-contract';

/** data.ScanSummary. */
export interface ScanSummary {
  collection: string;
  title: string | null;
  products: number;
  inOdoo: number;
  notInOdoo: string[];
  notActiveInOdoo: string[];
  multiVariant: string[];
  skippedConfig: number;
  flashSale: string[];
  htmlErrors: string[];
  byConfiguration: Record<string, number>;
  requests: number;
  constructorId: string | null;
  gridError: string | null;
  shopifyCount: number;
  gridOnly: string[];
  shopifyOnly: string[];
}

/** pipeline.CheckRun. `price`/`name`/`desc` are mutable (a test replaces `run.price`). */
export interface CheckRun {
  products: number;
  checked: number;
  doneSkipped: number;
  reopened: [key: string, changes: string[]][];
  price: [ProductRecord, CheckResult[]][];
  name: [ProductRecord, CheckResult[]][];
  desc: [ProductRecord, CheckResult[]][];
}
export type CheckOnly = 'price' | 'name' | 'desc';
export type CheckProductsFn = (db: DbHandle, rows: ProductRecord[], only?: CheckOnly) => Promise<CheckRun>;

export interface ProductStoreModule {
  /** db.upsert_product_json: JSON fields only, PDP-HTML fields untouched, shopify_updated_at kept when absent. */
  upsertProductJson(db: DbHandle, rec: NormalizedProduct, fetchedAt: string): void;
  /** db.update_product_html; parsed null = record the error only. */
  updateProductHtml(db: DbHandle, handle: string, parsed: Partial<ParsedPdp> | null, fetchedAt: string, error?: string | null): void;
  /** data.product_row. */
  productRow(db: DbHandle, handle: string): ProductRecord | null;
  /** data.collection_rows: page order, with `membership`. */
  collectionRows(db: DbHandle, handle: string): ProductRecord[];
}

export interface OdooLoadModule {
  /** data.load_odoo: reload only when the source name/date changed (or force). */
  loadOdoo(db: DbHandle, source: OdooSource, opts?: { force?: boolean; progress?: NotifyFn }): Promise<{
    reloaded: boolean; source: string; source_date: string; products: number; warnings?: string[];
  }>;
  /** data.odoo_summary. */
  odooSummary(db: DbHandle): { total: number; active_online: number; licensed: number; by_configuration: [string | null, number][] };
}

export interface CatalogModule {
  /** data.refresh_catalog: every product on the site, JSON only. */
  refreshCatalog(db: DbHandle, sf: StorefrontApi, progress?: NotifyFn): Promise<{ products: number; refreshed_at: string }>;
}

export interface SiteLinksModule {
  /** data.refresh_site_links: number of linked collections, null when the home page shows none (old marks kept). */
  refreshSiteLinks(db: DbHandle, sf: Pick<StorefrontApi, 'collectionPageHtml'> & Partial<StorefrontApi>): Promise<number | null>;
  siteLinksKnown(db: DbHandle): boolean;
}

/** A collection_children row. */
export interface ChildLink {
  parent: string;
  child: string;
  position: number;
  label: string | null;
  source: 'page' | 'manual';
  refreshed_at: string | null;
}
export interface BubblesModule {
  /** data.apply_manual_children(conn, path): parents whose page was never read; returns how many were applied. */
  applyManualChildren(db: DbHandle, file?: string): number;
  /** data.refresh_children: the bubbles stored, or null when the page could not be read. */
  refreshChildren(db: DbHandle, sf: Pick<StorefrontApi, 'collectionPageHtml'>, parent: string): Promise<[string, string][] | null>;
  markChildrenOnSite(db: DbHandle): void;
  childrenOf(db: DbHandle, parent: string): ChildLink[];
  /** child -> [(parent, label)]. */
  parentsOf(db: DbHandle): Record<string, [parent: string, label: string | null][]>;
}

export interface MembersModule {
  /** data.refresh_members(conn, sf, handle, fresh=True, shopify=True) → (summary, records in list order). */
  refreshMembers(db: DbHandle, sf: StorefrontApi, handle: string, opts?: { fresh?: boolean; shopify?: boolean; progress?: NotifyFn }): Promise<[ScanSummary, NormalizedProduct[]]>;
}
export interface MembersOfflineModule {
  /** data.members_offline: list from Constructor + the local catalog only (no lovepop.com request). */
  membersOffline(db: DbHandle, sf: Pick<StorefrontApi, 'constructorBrowse'>, handle: string, constructorId?: string | null): Promise<ScanSummary>;
}
export interface ScanCollectionModule {
  /** data.scan_collection: list + PDP HTML of every product. */
  scanCollection(db: DbHandle, sf: StorefrontApi, handle: string, opts?: { fetchPdp?: boolean; progress?: NotifyFn }): Promise<ScanSummary>;
}
export interface CheckCollectionModule {
  /** pipeline.check_collection: re-open changed Done products, check every product that is not done. */
  checkCollection(db: DbHandle, handle: string, only?: CheckOnly): Promise<CheckRun>;
  checkProducts: CheckProductsFn;
}
export interface SaveResultsModule {
  /** runner.save_results: replace the given items of one handle. */
  saveResults(db: DbHandle, handle: string, items: readonly string[], results: CheckResult[]): void;
}

export type { Membership };
