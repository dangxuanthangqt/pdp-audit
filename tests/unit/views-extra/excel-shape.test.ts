// Excel export structure against tests/fixtures/golden/excel-shape.json (Python openpyxl output): sheet order, header,
// widths, bold header on the grey fill, frozen first row, auto-filter = used range, status colours. With the golden
// audit.db (env PARITY_PYTHON_DB, migrated into a temp DB) every cell of the three fixture workbooks must match.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { afterAll, describe, expect, it } from 'vitest';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';
import { buildWorkbook, type ExportTarget } from '@/lib/export/build-workbook';
import { COLUMNS, FILLS, SUMMARY_WIDTHS, WIDTHS } from '@/lib/export/sheet-style';
import { migrateFromPython } from '@/lib/migrate/run-migration';
import { DEFAULT_FILTERS } from '@/lib/views/filters';
import { checkCollection } from '@/lib/scan/check-collection';
import { seedWeb } from '../../helpers/builders';
import { openMemoryDb } from '../../helpers/memory-db';

interface SheetShape {
  title: string; dimensions: string; max_row: number; max_column: number; freeze_panes: string; auto_filter: string;
  header: string[]; header_style: { bold: boolean; fill: string; fill_type: string }; column_widths: Record<string, number>;
  rows: unknown[][]; status_fill_by_row: (string | null)[];
}
interface Shape { sheet_order: string[]; sheets: SheetShape[] }
const fixture = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'tests', 'fixtures', 'golden', 'excel-shape.json'), 'utf8')) as {
  constants: { columns: string[]; widths: number[]; fills: Record<string, string> }; filters_fields: string[];
  shapes: Record<'one_collection_all_rows' | 'one_collection_issues_in_price_area' | 'two_collections', Shape>;
};

/** What export-excel-shape.py records, read back with exceljs (fill colours without the alpha byte). */
async function describeWorkbook(bytes: Buffer, maxRows?: number) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes as unknown as ArrayBuffer);
  return {
    sheet_order: wb.worksheets.map((w) => w.name),
    sheets: wb.worksheets.map((ws) => {
      const maxRow = ws.rowCount; // before getRow() below creates rows
      // openpyxl iter_rows(max_row=maxRows + 1) yields empty rows past the end of the sheet too
      const last = maxRows === undefined ? maxRow : maxRows + 1;
      const rows: unknown[][] = [];
      const fills: (string | null)[] = [];
      for (let r = 2; r <= last; r++) {
        const row = ws.getRow(r);
        rows.push(Array.from({ length: ws.columnCount }, (_, i) => row.getCell(i + 1).value ?? null));
        const fill = row.getCell(10).fill as ExcelJS.FillPattern | undefined;
        fills.push(ws.name !== 'Summary' && fill?.fgColor?.argb ? fill.fgColor.argb.slice(2) : null);
      }
      const view = ws.views[0] as { state?: string; ySplit?: number; xSplit?: number };
      const a1 = ws.getCell('A1');
      return {
        title: ws.name, auto_filter: String(ws.autoFilter), max_row: maxRow, max_column: ws.columnCount,
        frozen: [view.state, view.ySplit, view.xSplit ?? 0], header: (ws.getRow(1).values as unknown[]).slice(1),
        bold: a1.font?.bold, header_fill: (a1.fill as ExcelJS.FillPattern).fgColor?.argb?.slice(2),
        widths: Array.from({ length: ws.columnCount }, (_, i) => ws.getColumn(i + 1).width), rows, fills,
      };
    }),
  };
}

function expected(shape: Shape) {
  return {
    sheet_order: shape.sheet_order,
    sheets: shape.sheets.map((s) => ({
      title: s.title, auto_filter: s.auto_filter, max_row: s.max_row, max_column: s.max_column, frozen: ['frozen', 1, 0],
      header: s.header, bold: s.header_style.bold, header_fill: s.header_style.fill.slice(2),
      widths: Object.values(s.column_widths), rows: s.rows, fills: s.status_fill_by_row.map((f) => (f ? f.slice(2) : null)),
    })),
  };
}

describe('Excel export layout (seeded DB)', () => {
  it('constants equal export.py', () => {
    expect([...COLUMNS]).toEqual(fixture.constants.columns);
    expect([...WIDTHS]).toEqual(fixture.constants.widths);
    expect(FILLS).toEqual(fixture.constants.fills);
    expect(Object.keys(DEFAULT_FILTERS).sort()).toEqual(fixture.filters_fields);
  });

  it('sheets, header style, widths, freeze and auto-filter follow the Python shape', async () => {
    const h: DbHandle = openMemoryDb();
    try {
      seedWeb(h);
      await checkCollection(h, 'xmas');
      const got = await describeWorkbook(await buildWorkbook(h, [['xmas', null]]));
      const want = expected(fixture.shapes.one_collection_all_rows);
      expect(got.sheet_order).toEqual(want.sheet_order);
      for (const [g, w] of got.sheets.map((s, i) => [s, want.sheets[i]!] as const)) {
        expect([g.title, g.header, g.bold, g.header_fill, g.widths, g.frozen]).toEqual([w.title, w.header, w.bold, w.header_fill, w.widths, w.frozen]);
        expect(g.auto_filter).toBe(`A1:${g.title === 'Summary' ? 'J' : 'O'}${g.max_row}`);
      }
      expect(got.sheets[0]!.widths).toEqual([...SUMMARY_WIDTHS]);
      expect(got.sheets[1]!.fills.every((f) => f !== null && Object.values(FILLS).includes(f))).toBe(true);
    } finally {
      closeHandle(h);
    }
  });
});

const src = process.env.PARITY_PYTHON_DB?.trim();
describe.skipIf(!src)('Excel export of the migrated golden audit.db = the Python workbook, cell for cell', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-excel-golden-'));
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'pdp-audit.db');
  let h: DbHandle;
  const COLLECTION = 'advent-countdown-calendars';
  const cases: [keyof typeof fixture.shapes, ExportTarget[], number | undefined][] = [
    ['one_collection_all_rows', [[COLLECTION, null]], undefined],
    ['one_collection_issues_in_price_area', [[COLLECTION, { ...DEFAULT_FILTERS, show_done: true, issues: true, area: 'price' }]], 10],
    ['two_collections', [[COLLECTION, null], ['christmas-bouquets', null]], 10],
  ];
  it.each(cases)('%s', async (name, targets, maxRows) => {
    if (!h) {
      migrateFromPython({ from: src!, to: file, httpCache: false });
      h = openDatabase(file);
    }
    const got = await describeWorkbook(await buildWorkbook(h, targets), maxRows);
    expect(got).toEqual(expected(fixture.shapes[name]));
  }, 60_000);
  afterAll(() => h && closeHandle(h));
});
