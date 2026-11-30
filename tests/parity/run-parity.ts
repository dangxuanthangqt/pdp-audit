// Parity runs of the 17 checks against the Python golden results.
//   sample  committed: product-inputs-sample.jsonl + check-context-sample.json → check-results-sample.jsonl (CI)
//   full    local:     large/product-inputs.jsonl + large/odoo-parse.jsonl, indexes rebuilt by lib/checks/context.ts
//   db      local:     the golden audit.db snapshot read through lib/migrate/python-db-reader.ts (env PARITY_PYTHON_DB)

import fs from 'node:fs';
import path from 'node:path';
import { buildCheckers, loadCheckRules, type CatalogInput, type Checkers } from '@/lib/checks/context';
import { DescriptionChecker } from '@/lib/checks/description';
import { NameChecker, NameIndex } from '@/lib/checks/naming';
import { PeerIndex, PriceChecker } from '@/lib/checks/price';
import { checkProduct } from '@/lib/checks/runner';
import { makeSpellChecker } from '@/lib/checks/spelling/py-spellchecker';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import type { ProductRecord } from '@/lib/domain/product';
import { openPythonDb, readCatalog, toProductRecord, type PythonProductRow } from '@/lib/migrate/python-db-reader';
import { GOLDEN_DIR } from '../helpers/golden-fixtures';
import { compareRows, readAllowedDiffs, readGoldenRows, splitAllowed, toParityRow, type ParityRow } from './compare-rows';
import type { ParitySummary } from './report';

export const LARGE_DIR = path.join(GOLDEN_DIR, 'large');
export const largeFile = (name: string): string => path.join(LARGE_DIR, name);
export const hasLargeFixtures = (): boolean =>
  ['product-inputs.jsonl', 'check-results.jsonl', 'odoo-parse.jsonl', 'index-stats.json'].every((f) => fs.existsSync(largeFile(f)));

export function readJsonl<T>(file: string): T[] {
  return fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as T);
}

export interface ProductInputRow {
  handle: string;
  sku: string | null;
  in_catalog: boolean;
  scanned: boolean;
  product: PythonProductRow;
  odoo: OdooProduct | null;
}

/** Python `{**row["product"], "odoo": row["odoo"]}`. */
export const inputProduct = (row: ProductInputRow): ProductRecord =>
  toProductRecord(row.product, new Map(row.odoo && row.sku ? [[row.sku, row.odoo]] : []));

export interface SampleContext {
  peer_groups: { key: { configuration: string; subtype: string | null; size: number | null; licensed: boolean }; prices: [number, number][] }[];
  name_index_duplicates: Record<string, string[]>;
  name_index_info: Record<string, { sku: string | null; price: number | null }>;
  license_brands: Record<string, string>;
  price_license_names: string[];
  price_occasion_names: string[];
  name_license_names: string[];
  desc_license_words: string[];
  odoo_lookup: Record<string, OdooProduct>;
}

/** The checkers rebuilt from the committed context only (Python export-check-inputs.py `verify_sufficient`). */
export function sampleCheckers(ctx: SampleContext): Checkers {
  const rules = loadCheckRules();
  const price = new PriceChecker(rules.retail, rules.bundles, rules.priceSettings,
    (sku) => (Object.hasOwn(ctx.odoo_lookup, sku) ? ctx.odoo_lookup[sku] : undefined),
    { licenseNames: ctx.price_license_names, occasionNames: ctx.price_occasion_names });
  const peers = new PeerIndex();
  for (const { key: k, prices } of ctx.peer_groups) peers.setGroup([k.configuration, k.subtype, k.size, k.licensed], prices);
  price.peers = peers;
  const index = new NameIndex();
  for (const [title, handles] of Object.entries(ctx.name_index_duplicates)) index.byTitle.set(title, [...handles]);
  for (const [h, info] of Object.entries(ctx.name_index_info)) index.info.set(h, info);
  const spell = makeSpellChecker();
  const name = new NameChecker(rules.naming, rules.aliases, { index, licenseNames: ctx.name_license_names, spell, licenseBrands: ctx.license_brands });
  const desc = new DescriptionChecker(rules.description, spell, rules.naming.spellcheck_whitelist ?? [], ctx.desc_license_words);
  return { price, name, desc };
}

export const runProducts = (checkers: Checkers, products: readonly ProductRecord[]): ParityRow[] =>
  products.flatMap((p) => checkProduct(checkers, p).map((r) => toParityRow(p.handle, r)));

/** Compare produced rows with a golden file and split the diffs by allowed-diffs.yaml. */
export function summarize(label: string, products: number, rows: readonly ParityRow[], goldenFile: string): ParitySummary {
  const outcome = compareRows(readGoldenRows(goldenFile), rows);
  return { label, products, outcome, ...splitAllowed(outcome.diffs, readAllowedDiffs()) };
}

export function sampleParity(): ParitySummary {
  const ctx = JSON.parse(fs.readFileSync(path.join(GOLDEN_DIR, 'check-context-sample.json'), 'utf8')) as SampleContext;
  const products = readJsonl<ProductInputRow>(path.join(GOLDEN_DIR, 'product-inputs-sample.jsonl')).map(inputProduct);
  return summarize('committed sample', products.length, runProducts(sampleCheckers(ctx), products), path.join(GOLDEN_DIR, 'check-results-sample.jsonl'));
}

/** CatalogInput of the full fixture set (Odoo records from the loader output, catalog time from index-stats.json). */
export function largeFixtureInput(): { products: ProductRecord[]; input: CatalogInput } {
  const odoo = new Map(readJsonl<{ product: OdooProduct }>(largeFile('odoo-parse.jsonl')).map((r) => [r.product.sku!, r.product]));
  const stats = JSON.parse(fs.readFileSync(largeFile('index-stats.json'), 'utf8')) as { catalog_refreshed_at: string | null };
  const products = readJsonl<ProductInputRow>(largeFile('product-inputs.jsonl')).map(inputProduct);
  return { products, input: { odoo, products, catalogRefreshedAt: stats.catalog_refreshed_at } };
}

export function fullParity(source: { products: ProductRecord[]; input: CatalogInput }, label: string): { summary: ParitySummary; checkers: Checkers } {
  const checkers = buildCheckers(source.input);
  const rows = runProducts(checkers, source.products);
  return { summary: summarize(label, source.products.length, rows, largeFile('check-results.jsonl')), checkers };
}

/** The golden DB snapshot through the reader (read-only). */
export function dbSource(file: string): { products: ProductRecord[]; input: CatalogInput } {
  const db = openPythonDb(file);
  try {
    return readCatalog(db);
  } finally {
    db.close();
  }
}
