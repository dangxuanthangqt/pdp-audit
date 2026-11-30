// The loader against what Python made of the real export (scripts/python/export-odoo-parse.py): same SKU set and
// order, every field, every bundle component, every Python type, the warnings and the Active + Online census.
// Needs the real xlsx (not in git) and the large fixture, so it runs only on a machine that has both.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isActiveOnline } from '@/lib/sources/odoo-fields';
import { XlsxOdooSource } from '@/lib/sources/odoo-file';
import { GOLDEN_DIR, readGoldenJson, readGoldenJsonl } from '../../helpers/golden-fixtures';

const XLSX = process.env.PDP_ODOO_XLSX ?? path.resolve(import.meta.dirname, '../../../../lovepop-pdp-audit/data/odoo/Product_product.template_2026-11-11.xlsx');
const LARGE = path.join(GOLDEN_DIR, 'large');
const available = fs.existsSync(XLSX) && fs.existsSync(path.join(LARGE, 'odoo-parse.jsonl'));

interface Row { sku: string; row_index: number; product: Record<string, unknown>; python_types: Record<string, string> }
interface Summary { products: number; active_online: number; licensed: number; component_lines: number; products_with_components: number; warnings: number }

describe.skipIf(!available)('Odoo export vs the Python parse (19,199 products)', () => {
  it('matches odoo-parse.jsonl field by field, with Python types and warnings', async () => {
    const snap = await new XlsxOdooSource({ path: XLSX }).load();
    const rows = readGoldenJsonl<Row>('large/odoo-parse.jsonl');
    expect(snap.products.size).toBe(rows.length);
    const order = [...snap.products.keys()];
    for (const r of rows) {
      expect(order[r.row_index], `row_index of ${r.sku}`).toBe(r.sku);
      expect(snap.products.get(r.sku), r.sku).toEqual(r.product);
      expect(snap.pythonTypes!.get(r.sku), `python types of ${r.sku}`).toEqual(r.python_types);
    }
    expect(snap.warnings).toEqual(readGoldenJson<string[]>('large/odoo-parse-warnings.json'));
  }, 120_000);

  it('reproduces the committed summary: counts, Active + Online, components', async () => {
    const snap = await new XlsxOdooSource({ path: XLSX }).load();
    const summary = readGoldenJson<Summary>('odoo-parse-summary.json');
    const all = [...snap.products.values()];
    expect(all.length).toBe(summary.products);
    expect(all.filter(isActiveOnline).length).toBe(summary.active_online);
    expect(all.filter((p) => p.components!.length).length).toBe(summary.products_with_components);
    expect(all.reduce((n, p) => n + p.components!.length, 0)).toBe(summary.component_lines);
    expect(snap.warnings.length).toBe(summary.warnings);
  }, 120_000);
});
