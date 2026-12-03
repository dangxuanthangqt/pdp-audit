// Which collections the real run scans: E2E_REAL_COLLECTIONS (comma list of handles), else the smallest ones on the
// site, which are the cheapest to scan. Pure reading of the database copy; the same copy always gives the same answer.

import Database from 'better-sqlite3';
import { isValidHandle } from '@/lib/fetch/storefront';
import type { SizeProbe } from './live-collection-size';
import { REAL_ENV } from './real-run-paths';

export interface TargetCollection {
  handle: string;
  productCount: number;
}

const DEFAULT_MAX_PRODUCTS = 12;
/** A scan that reads more product pages than this is cancelled (real-scan-job.ts), and no collection that big is ever named. */
export const MAX_SCAN_PDPS = 80;
const MIN_PRODUCTS = 3;
const HOW_MANY = 2;
/** Stored sizes are often stale, so the smallest few are asked of the site until HOW_MANY really fit (one request each). */
const CANDIDATES = 12;

/**
 * On the site and small. Most collections of a real database were never scanned (no members, no results yet: the scan spec
 * creates them), so the size is the best number known: the last scan, else the grid, else the count of collections.json.
 */
const AUTO_SQL = `
  SELECT handle, size AS productCount FROM (
    SELECT handle, COALESCE(product_count, grid_count, reported_count) AS size FROM collections WHERE on_site = 1)
  WHERE size BETWEEN ? AND ?
  ORDER BY size, handle
  LIMIT ${CANDIDATES}`;

function maxProducts(): number {
  const raw = process.env[REAL_ENV.maxProducts]?.trim();
  if (!raw) return DEFAULT_MAX_PRODUCTS;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < MIN_PRODUCTS || n > MAX_SCAN_PDPS) {
    throw new Error(`${REAL_ENV.maxProducts} must be a whole number from ${MIN_PRODUCTS} to ${MAX_SCAN_PDPS} (got "${raw}")`);
  }
  return n;
}

async function fromEnv(db: Database.Database, list: string, probe: SizeProbe): Promise<TargetCollection[]> {
  const handles = [...new Set(list.split(',').map((h) => h.trim()).filter(Boolean))];
  if (handles.length === 0 || handles.length > HOW_MANY) {
    throw new Error(`${REAL_ENV.collections} must list 1 or ${HOW_MANY} handles (got "${list}"): a real run scans little on purpose`);
  }
  const out: TargetCollection[] = [];
  for (const handle of handles) {
    if (!isValidHandle(handle)) throw new Error(`${REAL_ENV.collections}: "${handle}" is not a valid handle (letters, digits, "_" and "-")`);
    const row = db.prepare('SELECT COALESCE(product_count, grid_count, reported_count) AS productCount FROM collections WHERE handle = ?').get(handle) as { productCount: number | null } | undefined;
    if (!row) throw new Error(`${REAL_ENV.collections}: the collection "${handle}" is not in the database copy (is the handle right? was the catalog refreshed?)`);
    const live = await probe(handle);
    if (live !== null && live > MAX_SCAN_PDPS) {
      throw new Error(`${REAL_ENV.collections}: "${handle}" lists ${live >= 250 ? '250 or more' : live} products on the site (more than ${MAX_SCAN_PDPS}): a real run scans little on purpose`);
    }
    out.push({ handle, productCount: live ?? row.productCount ?? 0 });
  }
  return out;
}

/** Any collection on the site, for the one preflight request that runs before the real choice. */
export function preflightHandle(dbFile: string): string {
  const db = new Database(dbFile, { readonly: true, fileMustExist: true, timeout: 10_000 });
  try {
    const row = db.prepare('SELECT handle FROM collections WHERE on_site = 1 ORDER BY handle LIMIT 1').get() as { handle: string } | undefined;
    if (!row) throw new Error('the database copy has no collection on the site: refresh the catalog in the app first');
    return row.handle;
  } finally {
    db.close();
  }
}

/** `probe` gives the size the site reports now (null: unknown, the stored size stands, as when the site is blocking us). */
export async function selectTargetCollections(dbFile: string, probe: SizeProbe): Promise<TargetCollection[]> {
  const db = new Database(dbFile, { readonly: true, fileMustExist: true, timeout: 10_000 });
  try {
    const list = process.env[REAL_ENV.collections]?.trim();
    if (list) return await fromEnv(db, list, probe);
    const max = maxProducts();
    const found: TargetCollection[] = [];
    for (const c of db.prepare(AUTO_SQL).all(MIN_PRODUCTS, max) as TargetCollection[]) {
      const live = (await probe(c.handle)) ?? c.productCount;
      if (live >= MIN_PRODUCTS && live <= max) found.push({ handle: c.handle, productCount: live });
      if (found.length === HOW_MANY) break;
    }
    if (found.length === 0) {
      throw new Error(
        `no collection fits (on the site, ${MIN_PRODUCTS}-${max} products today, among the ${CANDIDATES} smallest stored). ` +
        `Name one with ${REAL_ENV.collections}=handle, or raise ${REAL_ENV.maxProducts}.`,
      );
    }
    return found;
  } finally {
    db.close();
  }
}

/** The targets of this run, as the global setup exported them. */
export function readTargets(): TargetCollection[] {
  const raw = process.env[REAL_ENV.targets];
  if (!raw) throw new Error(`${REAL_ENV.targets} is not set: the real-data specs run only through their Playwright global setup.`);
  return JSON.parse(raw) as TargetCollection[];
}
