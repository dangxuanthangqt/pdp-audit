// scanCollection's optional per-PDP callback (structured scan progress). The scan result must not depend on it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { scanCollection } from '@/lib/scan/scan-collection';
import type { ScanProgressDetail } from '@/lib/jobs/scan-progress-detail';
import { db, storefront } from './on-item-fixtures';

const tmpDirs: string[] = [];
afterEach(() => {
  for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

describe('scanCollection onItem', () => {
  it('is called once per PDP, after it is processed, with the running counters', async () => {
    const seen: [ScanProgressDetail, number][] = [];
    const s = await scanCollection(await db(), storefront(), 'c', { onItem: (d, total) => seen.push([d, total]) });

    expect(seen.map(([, total]) => total)).toEqual([4, 4, 4, 4]);
    expect(seen.map(([d]) => d)).toEqual([
      { v: 1, handle: 'b-card', sku: 'LP1', title: 'B-Card', source: 'network', outcome: 'ok', done: 1, errors: 0, flash_sale: 0, not_in_odoo: 0 },
      { v: 1, handle: 'woodland-pack', sku: 'VB2', title: 'Woodland-Pack', source: 'network', outcome: 'flash_sale', done: 2, errors: 0, flash_sale: 1, not_in_odoo: 0 },
      { v: 1, handle: 'sub', sku: 'SUB', title: 'Sub', source: 'network', outcome: 'ok', done: 3, errors: 0, flash_sale: 1, not_in_odoo: 0 },
      // ghost: the PDP is a 404 (html_error) and the SKU is not in Odoo, counted in the same call
      { v: 1, handle: 'ghost', sku: 'LP999', title: 'Ghost', source: 'network', outcome: 'html_error', done: 4, errors: 1, flash_sale: 1, not_in_odoo: 1 },
    ]);
    // the last counters are the summary's own
    const last = seen[3]![0];
    expect([last.errors, last.flash_sale, last.not_in_odoo]).toEqual([s.htmlErrors.length, s.flashSale.length, s.notInOdoo.length]);
  });

  it('cuts a very long product title to 120 characters before it goes into the progress message', async () => {
    const long = 'T'.repeat(500);
    const seen: ScanProgressDetail[] = [];
    await scanCollection(await db(), storefront(null, undefined, { 'b-card': long }), 'c', { onItem: (d) => seen.push(d) });
    expect(seen[0]!.title).toBe('T'.repeat(120));
    expect(seen[1]!.title).toBe('Woodland-Pack'); // short titles are untouched
  });

  it('says cache when the PDP HTML came from the local cache and network when lovepop.com was asked', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scan-on-item-'));
    tmpDirs.push(dir);
    const sources = async () => {
      const out: (string | undefined)[] = [];
      await scanCollection(await db(), storefront(dir), 'c', { onItem: (d) => out.push(d.source) });
      return out;
    };
    expect(await sources()).toEqual(['network', 'network', 'network', 'network']);
    expect(await sources()).toEqual(['cache', 'cache', 'cache', 'network']); // the 404 page was never cached
  });

  it('leaves the scan result byte-identical to a scan without it', async () => {
    const without = await scanCollection(await db(), storefront(), 'c');
    const withIt = await scanCollection(await db(), storefront(), 'c', { onItem: () => undefined });
    expect(JSON.stringify(withIt)).toBe(JSON.stringify(without));
  });

  it('replaces the "[i/n] handle" line; without it the line is emitted exactly as before', async () => {
    const lines = async (onItem?: () => void) => {
      const out: string[] = [];
      await scanCollection(await db(), storefront(), 'c', { progress: (m) => out.push(m), onItem });
      return out.filter((m) => m.startsWith('  ['));
    };
    expect(await lines()).toEqual(['  [1/4] b-card', '  [2/4] woodland-pack', '  [3/4] sub', '  [4/4] ghost']);
    expect(await lines(() => undefined)).toEqual([]);
  });

  it('is not called when the PDPs are not fetched', async () => {
    let calls = 0;
    await scanCollection(await db(), storefront(), 'c', { fetchPdp: false, onItem: () => { calls += 1; } });
    expect(calls).toBe(0);
  });

  it('an error thrown by onItem (the job was stopped) ends the scan at once', async () => {
    let calls = 0;
    const stop = new Error('stopped');
    await expect(scanCollection(await db(), storefront(), 'c', { onItem: () => { calls += 1; if (calls === 2) throw stop; } })).rejects.toBe(stop);
    expect(calls).toBe(2);
  });
});
