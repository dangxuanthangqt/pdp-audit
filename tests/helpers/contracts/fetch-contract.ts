// API the ported fetch / Odoo tests expect from phase 03 (lib/fetch/**, lib/sources/**). Network access is
// injected (lib/domain/injectables.ts): `fetch` replaces httpx.MockTransport, `sleep`/`clock` the real time.

import type { ClockFn, FetchLike, NotifyFn, SleepFn } from '@/lib/domain/injectables';
import type { OdooProduct, OdooSource } from '@/lib/domain/odoo-product';
import type { ProductRecord } from '@/lib/domain/product';

/** http.PoliteClient(base_url, max_rps=, cache_dir=, user_agent=, max_retries=, transport=, sleep=, clock=). */
export interface PoliteClientOptions {
  fetch?: FetchLike;
  sleep?: SleepFn;
  clock?: ClockFn;
  /** null = no HTTP cache (Python cache_dir=None). */
  cacheDir?: string | null;
  maxRetries?: number;
  maxRps?: number;
  userAgent?: string;
  /** 429 evidence log file; null = do not write (Python tests monkeypatch BLOCK_LOG to a temp file). */
  rateLimitLog?: string | null;
}
export interface PoliteClientApi {
  readonly requestCount: number;
  readonly rateLimited: boolean;
  /** Messages while waiting on a 429 (Python `client.notify`). */
  notify: NotifyFn | null;
  /** http.get_text(path, max_age=None): reuse the cache only when younger than maxAge seconds. */
  getText(path: string, opts?: { maxAge?: number | null }): Promise<string>;
}
export interface PoliteClientModule {
  PoliteClient: new (baseUrl?: string, opts?: PoliteClientOptions) => PoliteClientApi;
  FetchError: new (message: string) => Error;
  NotFound: new (message: string) => Error;
  RateLimited: new (message: string) => Error;
}

/** A Shopify products.json / collection products.json item, as received. */
export type ShopifyProductJson = Record<string, unknown> & { handle: string };
/** Constructor.io browse result item. */
export type ConstructorItem = { data?: { url?: string; [k: string]: unknown }; [k: string]: unknown };

/** storefront.Storefront(client=None, constructor=None). Methods are plain properties so tests can replace them. */
export interface StorefrontApi {
  client: PoliteClientApi;
  collections(): Promise<ShopifyProductJson[]>;
  collectionProducts(handle: string): Promise<ShopifyProductJson[]>;
  allProducts(progress?: (page: number, n: number) => void): Promise<ShopifyProductJson[]>;
  collectionPageHtml(handle: string): Promise<string>;
  productJs(handle: string): Promise<Record<string, unknown>>;
  constructorBrowse(collectionId: string, key: string): Promise<ConstructorItem[]>;
  pdpHtml(handle: string, maxAge?: number | null): Promise<string>;
}
export interface StorefrontModule {
  Storefront: new (client?: PoliteClientApi, constructorClient?: PoliteClientApi) => StorefrontApi;
  /** storefront.collection_handle_from(ref): handle from a handle or any collection URL. */
  collectionHandleFrom(ref: string): string;
}

/** parse.parse_pdp_html result. */
export interface ParsedPdp {
  flash_sale: boolean;
  flash_sale_metafield: string | null;
  flash_sale_badge_text: string | null;
  metafields: Record<string, unknown>;
  metafields_found: boolean;
  personalize: boolean | null;
}
export interface HtmlParseModule {
  parsePdpHtml(html: string): ParsedPdp;
  parseCollectionGridConfig(html: string): { constructor_id: string | null; enabled: boolean; key: string | null };
  constructorHandle(item: ConstructorItem): string | null;
  /** [(child handle, label)] of the bubble carousel, own handle excluded. */
  parseCollectionBubbles(html: string, ownHandle?: string | null): [handle: string, label: string][];
  /** data.site_link_handles: collection handles linked from a page (lower-cased). */
  siteLinkHandles(html: string): Set<string>;
}
export interface DescriptionParseModule {
  parseDescription(bodyHtml: string | null | undefined): {
    cover_text: string | null;
    inside_text: string | null;
    description_text: string;
  };
}
/** parse.normalize_product(_js): the storefront part of a products row. */
export type NormalizedProduct = Partial<Omit<ProductRecord, 'odoo'>> & { handle: string };
export interface ProductNormalizeModule {
  normalizeProduct(p: ShopifyProductJson): NormalizedProduct;
  normalizeProductJs(p: Record<string, unknown>): NormalizedProduct;
}

export interface OdooFileModule {
  /** odoo.XlsxOdooSource(path=None, columns_file=..., directory=...); the columns are the table itself (the database holds it). */
  XlsxOdooSource: new (opts?: { path?: string; columns?: Record<string, string>; directory?: string }) => OdooSource;
  /** odoo.newest_export(directory): newest *.xlsx, Excel lock files (~$…) ignored. */
  newestExport(directory: string): string;
  OdooColumnError: new (message: string) => Error;
}
export interface OdooFieldsModule {
  isActiveOnline(p: OdooProduct): boolean;
  licenseName(p: OdooProduct): string | null;
  isLicensed(p: OdooProduct): boolean;
}
