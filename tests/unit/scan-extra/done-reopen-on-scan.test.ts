// Step 7 of phase 05: a rescan re-opens a Done product whose content changed (lib/signoff/reopen.ts, field-level diff)
// and checks it again, while an unchanged Done product is skipped. Image results go stale by themselves: like Python,
// staleness is computed when read (stored fingerprint vs the content the scan just stored).
import { describe, expect, it } from 'vitest';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import { PoliteClient } from '@/lib/fetch/polite-client';
import { Storefront } from '@/lib/fetch/storefront';
import { productRow } from '@/lib/scan/product-store';
import { markDone } from '@/lib/signoff/done';
import { contentFingerprint, imageNeedsCheck } from '@/lib/signoff/image-staleness';
import { createWorker } from '@/worker/index';
import { makeScanJob } from '@/worker/jobs/scan';
import { PDP_PLAIN, seedWeb, shopProduct } from '../../helpers/builders';
import { jsonResponse, mockTransport, noSleep, statusResponse, textResponse } from '../../helpers/http-fakes';
import { exec, one, openMemoryDb, scalar } from '../../helpers/memory-db';
import { testJobDeps } from './migrated-db-fixture';

const PAGE_NO_GRID = '<html><collection-controller data-collection-handle="xmas"></collection-controller></html>';

function storefront(list: Record<string, unknown>[]) {
  const shop = mockTransport((_req, url) => {
    if (url.pathname === '/collections/xmas') return textResponse(PAGE_NO_GRID);
    if (url.pathname === '/collections/xmas/products.json') return jsonResponse({ products: url.searchParams.get('page') === '1' ? list : [] });
    if (url.pathname.startsWith('/products/')) return textResponse(PDP_PLAIN);
    return statusResponse(404);
  });
  const opts = { sleep: noSleep, cacheDir: null, rateLimitLog: null, maxRetries: 0 };
  return () => new Storefront(new PoliteClient('https://shop.test', { fetch: shop, ...opts }), new PoliteClient('https://cio.test', { fetch: () => statusResponse(500), ...opts }));
}

describe('a rescan after Done', () => {
  it('re-opens the changed Done product with its diff and checks it; an unchanged Done product stays skipped', async () => {
    const h = openMemoryDb();
    seedWeb(h); // xmas: penguin LP16001 $19, moose LP16002 $30, tree LP16003 $13
    const penguin = productRow(h, 'penguin')!;
    const moose = productRow(h, 'moose')!;
    exec(h, "INSERT INTO image_checks(handle, result, fingerprint, checked_at) VALUES('tree', '{\"status\": \"PASS\"}', ?, '2026-11-20T10:00:00')",
      contentFingerprint(productRow(h, 'tree')!));
    expect(imageNeedsCheck(h.db, productRow(h, 'tree')!)).toBe(false);

    // The storefront now shows penguin at $24 (new title too) and moose exactly as stored.
    const asStored = (p: typeof moose, price: string) => ({
      ...shopProduct(p.handle, p.sku!, price), title: p.title, body_html: '', product_type: null, tags: [], images: p.image_urls.map((src) => ({ src })),
    });
    const list = [{ ...asStored(penguin, '24.00'), title: 'Holiday Penguin Plushpop Card (new)' }, asStored(moose, '30.00'), shopProduct('tree', 'LP16003')];
    markDone(h, penguin);
    const run = async () => {
      const id = enqueueJob(h.db, { type: 'scan', payload: { handle: 'xmas', offline: false, gridId: null, fetchPdp: true, only: null } });
      await createWorker({ handle: h, handlers: { scan: makeScanJob(testJobDeps(storefront(list))) }, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }).tick();
      return getJob(h.db, id)!;
    };
    const job = await run();
    expect(job.status).toBe('done');
    const check = (job.result as { check: { reopened: [string, string[]][]; done_skipped: number; checked: number } }).check;
    expect(check.reopened.map(([k]) => k)).toEqual(['LP16001']);
    expect(check.reopened[0]![1]).toContain('price $19 → $24');
    expect(check.done_skipped).toBe(0); // re-opened = no longer Done: checked again
    expect(one(h, "SELECT reopened_at IS NOT NULL AS r FROM signoffs WHERE sku='LP16001'")!.r).toBe(1);
    expect(scalar(h, "SELECT COUNT(*) FROM check_results WHERE handle='penguin'")).toBe(17);
    expect(imageNeedsCheck(h.db, productRow(h, 'tree')!)).toBe(true); // content changed since the image check

    markDone(h, productRow(h, 'moose')!);
    const again = await run();
    const second = (again.result as { check: { reopened: unknown[]; done_skipped: number } }).check;
    expect(second.reopened).toEqual([]); // moose unchanged since its Done
    expect(second.done_skipped).toBe(1);
  });
});
