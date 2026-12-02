// Scan one collection online (Python `data.scan_collection`): the product list (members.ts), then each PDP's HTML for
// the Flash Sale badge and the Personalize button. Each PDP result is written in its own short transaction, so a
// RateLimited stop keeps everything read before it (the job then fails with the Python message).

import { currentSkipConfigurations } from '@/lib/rules/skip-configurations';
import { eq } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { collections } from '@/lib/db/schema/catalog';
import { nowIso } from '@/lib/db/time';
import type { NotifyFn } from '@/lib/domain/injectables';
import { parsePdpHtml, type ParsedPdp } from '@/lib/fetch/html-parse';
import { FetchError, RateLimited } from '@/lib/fetch/http-errors';
import { DETAIL_TITLE_MAX, type ScanProgressDetail } from '@/lib/jobs/scan-progress-detail';
import { isActiveOnline } from '@/lib/sources/odoo-fields';
import { pyStr } from '@/lib/py-compat/py-repr';
import { refreshMembers, type MembersStorefront } from './members';
import { odooProduct, updateProductHtml } from './product-store';
import { tallyOdoo, type ScanSummary } from './scan-summary';

export interface ScanStorefront extends MembersStorefront {
  client: { readonly requestCount: number };
  pdpHtml(handle: string, maxAge?: number | null): Promise<string>;
}

/** Python `str(x)` for the "handle (sku)" notes (`None` when there is no SKU). */
const s = (v: unknown): string => pyStr(v ?? null);

/**
 * parse_pdp_html. A ProductMetafields block that is not a JSON object throws TypeError in html-parse.ts (Python:
 * AttributeError, which stopped the whole scan); here it is recorded as that product's html_error instead.
 */
export function parsePdp(html: string): ParsedPdp {
  try {
    return parsePdpHtml(html);
  } catch (e) {
    if (e instanceof TypeError) throw new FetchError(`Unreadable PDP page: ${e.message}`);
    throw e;
  }
}

export interface ScanOptions {
  fetchPdp?: boolean;
  progress?: NotifyFn;
  /**
   * Called after each PDP is processed (never when `fetchPdp` is false) with what it gave, the counters so far and the number
   * of PDPs. When given, it takes the place of the "  [i/n] handle" progress line; it may throw to stop the scan (JobStopped).
   */
  onItem?: (detail: ScanProgressDetail, total: number) => void;
}

export async function scanCollection(h: DbHandle, sf: ScanStorefront, handle: string, opts: ScanOptions = {}): Promise<ScanSummary> {
  const { fetchPdp = true, progress, onItem } = opts;
  const startRequests = sf.client.requestCount;
  const [summary, recs] = await refreshMembers(h, sf, handle, { progress });
  const skip = currentSkipConfigurations();

  for (const [i, rec] of recs.entries()) {
    let outcome: ScanProgressDetail['outcome'] = 'ok';
    let source: ScanProgressDetail['source'];
    if (fetchPdp) {
      if (!onItem) progress?.(`  [${i + 1}/${recs.length}] ${rec.handle}`);
      const requestsBefore = sf.client.requestCount;
      try {
        const parsed = parsePdp(await sf.pdpHtml(rec.handle));
        updateProductHtml(h, rec.handle, parsed, nowIso());
        if (parsed.flash_sale) {
          summary.flashSale.push(rec.handle);
          outcome = 'flash_sale';
        }
      } catch (e) {
        if (e instanceof RateLimited || !(e instanceof FetchError)) throw e;
        updateProductHtml(h, rec.handle, null, nowIso(), e.message);
        summary.htmlErrors.push(`${rec.handle}: ${e.message}`);
        outcome = 'html_error';
      }
      source = sf.client.requestCount > requestsBefore ? 'network' : 'cache';
    }
    if ((rec.variant_count ?? 0) > 1) summary.multiVariant.push(rec.handle);
    const op = odooProduct(h, rec.sku);
    if (op === null) {
      summary.notInOdoo.push(`${rec.handle} (${s(rec.sku)})`);
    } else {
      if (!isActiveOnline(op)) summary.notActiveInOdoo.push(`${rec.handle} (${s(rec.sku)}: ${s(op.shopify_status)})`);
      tallyOdoo(summary, op, skip);
    }
    if (fetchPdp && onItem) {
      onItem({
        v: 1, handle: rec.handle, ...(rec.sku ? { sku: rec.sku } : {}), ...(rec.title ? { title: rec.title.slice(0, DETAIL_TITLE_MAX) } : {}), source, outcome,
        done: i + 1, errors: summary.htmlErrors.length, flash_sale: summary.flashSale.length, not_in_odoo: summary.notInOdoo.length,
      }, recs.length);
    }
  }

  h.db.update(collections).set({ lastScannedAt: nowIso() }).where(eq(collections.handle, handle)).run();
  summary.requests = sf.client.requestCount - startRequests;
  return summary;
}
