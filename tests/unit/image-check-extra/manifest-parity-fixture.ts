// The manifest parity fixture (tests/fixtures/image-check): the same products, Odoo records, Done and checked rows
// the Python generator seeded, and the same fake CDN, so build_batch and buildBatch see identical input.
import fs from 'node:fs';
import path from 'node:path';
import type { DbHandle } from '@/lib/db/client';
import type { FetchLike } from '@/lib/domain/injectables';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import { pyJsonString } from '@/lib/py-compat/json-dumps';
import { insertOdoo } from '../../helpers/builders';
import { statusResponse } from '../../helpers/http-fakes';
import { exec } from '../../helpers/memory-db';

const DIR = path.join(process.cwd(), 'tests', 'fixtures', 'image-check');

type Reply = { status: number; content_type?: string; body?: string };
interface Input {
  collection: string;
  products: { handle: string; sku: string | null; title: string | null; description_text: string | null; cover_text: string | null;
    inside_text: string | null; personalize: number | null; image_urls: string[]; done?: boolean; checked?: boolean }[];
  odoo: Record<string, OdooProduct>;
  responses: Record<string, Reply[]>;
}
export interface Expected {
  image_checks: { handle: string; result: string; checked_at: string }[];
  skipped: Record<string, number>;
  requested: string[];
  sleeps: number[];
  manifest_text: string;
  parts: { file: string; text: string; images_to_view: number }[];
}

export const input = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest-parity-input.json'), 'utf8')) as Input;
export const expected = JSON.parse(fs.readFileSync(path.join(DIR, 'python-manifest-expected.json'), 'utf8')) as Expected;

export function seedParity(h: DbHandle): void {
  input.products.forEach((p, i) => {
    exec(h, "INSERT INTO products(handle, sku, title, description_text, cover_text, inside_text, image_urls, personalize, tags, metafields) VALUES(?,?,?,?,?,?,?,?,'[]','{}')",
      p.handle, p.sku, p.title, p.description_text, p.cover_text, p.inside_text, JSON.stringify(p.image_urls), p.personalize);
    exec(h, 'INSERT INTO collection_products(collection, handle, position) VALUES(?,?,?)', input.collection, p.handle, i);
    if (p.done) exec(h, "INSERT INTO signoffs(sku, done_at) VALUES(?, '2026-11-20T10:00:00')", p.sku);
  });
  for (const [sku, rec] of Object.entries(input.odoo)) insertOdoo(h, sku, rec.product_configuration ?? null, rec.product_type ?? null, 1, rec);
  for (const c of expected.image_checks) {
    exec(h, "INSERT INTO image_checks(handle, result, checked_at, model_note) VALUES(?,?,?,'Claude Code')", c.handle, c.result, c.checked_at);
  }
}

/** The Python handler: answers by URL path, one reply per call, the last one repeated; records every URL. */
export function parityCdn(requested: string[]): FetchLike {
  const calls = new Map<string, number>();
  return (req) => {
    requested.push(req.url);
    const p = new URL(req.url).pathname;
    const seq = input.responses[p]!;
    const n = calls.get(p) ?? 0;
    calls.set(p, n + 1);
    const r = seq[Math.min(n, seq.length - 1)]!;
    if (r.status !== 200) return statusResponse(r.status);
    return statusResponse(200, { 'content-type': r.content_type! }, new TextEncoder().encode(r.body!));
  };
}

/**
 * The TS manifest text in the generator's terms: created_at → <CREATED_AT>, the top-level prompt_version line dropped,
 * and the batch paths → <BATCH>/… (TS keeps images under images/ and results under results/; Python has both in the
 * batch folder). Path separators are made "/" so the comparison also holds on Windows.
 */
export function normaliseTsManifest(text: string, batchDir: string): string {
  const esc = (s: string) => pyJsonString(s, false).slice(1, -1);
  const sep = esc(path.sep);
  let out = text.replace(/\n {2}"prompt_version": "[^"]*",/, '').replace(/"created_at": "[^"]*"/, '"created_at": "<CREATED_AT>"');
  for (const sub of ['images', 'results']) out = out.replaceAll(`${esc(batchDir)}${sep}${sub}${sep}`, '<BATCH>/');
  out = out.replaceAll(esc(batchDir), '<BATCH>');
  return out.replace(/<BATCH>[^"]*/g, (m) => m.replaceAll('\\\\', '/'));
}
