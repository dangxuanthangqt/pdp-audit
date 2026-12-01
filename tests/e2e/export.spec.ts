// Requirement E2E 8: "Xuất Excel" on a collection page downloads a workbook that exceljs opens, with the sheets and
// headers of the Python export (tests/fixtures/golden/excel-shape.json) and one row per check row the page lists.

import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { expect, test } from './support/e2e-test';
import { collectionReadModel } from './support/read-models';
import { PROJECT_ROOT } from './support/seed-run-directory';

const HANDLE = 'holiday-card-packs';
interface SheetShape { title: string; header: string[] }
const SHAPE = (JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'tests', 'fixtures', 'golden', 'excel-shape.json'), 'utf8')) as {
  shapes: { one_collection_all_rows: { sheet_order: string[]; sheets: SheetShape[] } };
}).shapes.one_collection_all_rows;

const rowValues = (ws: ExcelJS.Worksheet, n: number): unknown[] => (ws.getRow(n).values as unknown[]).slice(1); // exceljs rows are 1-based

test('Xuất Excel downloads a workbook with the Python sheets, headers and every listed row', async ({ page, request }, testInfo) => {
  const view = await collectionReadModel(request, HANDLE);
  const listedRows = view.products.reduce((n, p) => n + p.rows.length, 0);

  await page.goto(`/collections/${HANDLE}`);
  const downloading = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Xuất Excel', exact: true }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(new RegExp(`^pdp-audit-${HANDLE}-\\d{8}-\\d{4}\\.xlsx$`));
  await expect(page.getByText(`Đã tải ${download.suggestedFilename()}`)).toBeVisible();
  const file = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(file);

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  expect(wb.worksheets.map((ws) => ws.name)).toEqual(SHAPE.sheet_order);
  for (const shape of SHAPE.sheets) expect(rowValues(wb.getWorksheet(shape.title)!, 1), shape.title).toEqual(shape.header);

  const summary = wb.getWorksheet('Summary')!;
  const totals = Object.fromEntries(SHAPE.sheets[0]!.header.map((h, i) => [h, rowValues(summary, 2)[i]]));
  expect(totals).toMatchObject({ Collection: HANDLE, Title: view.title, Products: view.total, 'Exported rows': listedRows });

  const detail = SHAPE.sheet_order.slice(1).map((name) => wb.getWorksheet(name)!);
  expect(detail.reduce((n, ws) => n + ws.actualRowCount - 1, 0)).toBe(listedRows);
  for (const ws of detail) {
    for (let r = 2; r <= ws.actualRowCount; r++) expect(rowValues(ws, r)[0], `${ws.name} row ${r}`).toBe(HANDLE);
  }
});
