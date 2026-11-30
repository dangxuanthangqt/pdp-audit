// Fixtures of tests/test_image_desc.py: seeded file DB with BATCH_ROOT in tmp, the fake CDN, result(), write_results().
import fs from 'node:fs';
import path from 'node:path';
import type { DbHandle } from '@/lib/db/client';
import type { FetchLike } from '@/lib/domain/injectables';
import { seedWeb } from '../../helpers/builders';
import { statusResponse } from '../../helpers/http-fakes';
import { tmpPathFixture } from '../../helpers/memory-db';
import { portedModule } from '../../helpers/ported-module';

export const tmp = tmpPathFixture();

/** @pytest.fixture conn: BATCH_ROOT → tmp_path / "batches", file DB seeded like test_web. */
export function imageConn(): { conn: DbHandle; batchRoot: string } {
  const dir = tmp.tmpPath();
  const conn = tmp.connect(path.join(dir, 't.db'));
  seedWeb(conn);
  return { conn, batchRoot: path.join(dir, 'batches') };
}

/** fake_cdn(seen): records every URL; moose2 is missing; tree images are PNG, the rest JPEG; same bytes for all. */
export function fakeCdn(seen: string[]): FetchLike {
  return (req) => {
    seen.push(req.url);
    const p = new URL(req.url).pathname;
    if (p.includes('moose2')) return statusResponse(404);
    return statusResponse(200, { 'content-type': p.includes('tree') ? 'image/png' : 'image/jpeg' }, new TextEncoder().encode('img'));
  };
}

type Check = { status: string; reason?: string };
/** result(handle, sku, overall="PASS", **over). */
export async function result(handle: string, sku: string, overall = 'PASS', over: Record<string, Check> = {}) {
  const { CHECK_KEYS } = await portedModule('lib/image-check/results-schema.ts');
  const checks: Record<string, Check> = Object.fromEntries(CHECK_KEYS.map((k) => [k, { status: 'PASS', reason: '' }]));
  Object.assign(checks, over);
  return { handle, sku, overall, checks,
    observations: { removable_badge: true, loooooong_size: null, ornament_type_seen: null },
    summary: overall === 'PASS' ? '' : 'see checks' };
}

/** write_results(conn, results, collection="xmas") → path of results.json in the collection's batch folder. */
export async function writeResults(batchRoot: string, results: unknown[], collection = 'xmas'): Promise<string> {
  const d = (await portedModule('lib/image-check/manifest.ts')).batchDir(collection, batchRoot);
  fs.mkdirSync(d, { recursive: true });
  const p = path.join(d, 'results.json');
  fs.writeFileSync(p, JSON.stringify({ collection, checked_at: '2026-11-26T10:00:00Z', results }), 'utf8');
  return p;
}

export const productRow = async (conn: DbHandle, handle: string) =>
  (await portedModule('lib/scan/product-store.ts')).productRow(conn, handle)!;
