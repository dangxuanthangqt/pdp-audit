// Real data, no network: "Xuất Excel" on each target collection downloads a workbook with the sheets and headers of the
// Python export (tests/fixtures/golden/excel-shape.json) and exactly the check rows the collection read model lists.
// The file holds internal prices: it is saved under test-results-real/ only (git-ignored, removed with the output).

import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { collectionReadModel } from '../e2e/support/read-models';
import { expect, test } from './support/real-e2e-test';
import { PROJECT_ROOT } from './support/real-run-paths';
import { membersOf } from './support/scan-result-invariants';

interface SheetShape { title: string; header: string[] }
const SHAPE = (JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'tests', 'fixtures', 'golden', 'excel-shape.json'), 'utf8')) as {
  shapes: { one_collection_all_rows: { sheet_order: string[]; sheets: SheetShape[] } };
}).shapes.one_collection_all_rows;

const rowValues = (ws: ExcelJS.Worksheet, n: number): unknown[] => (ws.getRow(n).values as unknown[]).slice(1); // exceljs rows are 1-based

for (const index of [0, 1]) {
  test(`target ${index + 1}: Xuất Excel holds the sheets, headers and every row the page lists`, async ({ page, request, targets }, testInfo) => {
    const target = targets[index];
    test.skip(!target, `only ${targets.length} target collection(s) this run`);
    if (!target) return;
    test.skip(membersOf(target.handle).length === 0, `${target.handle} has no stored products (scan it first)`);
    const handle = target.handle;
    const view = await collectionReadModel(request, handle);
    const listedRows = view.products.reduce((n, p) => n + p.rows.length, 0);

    await page.goto(`/collections/${handle}`);
    const downloading = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Xuất Excel', exact: true }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toMatch(new RegExp(`^pdp-audit-${handle}-\\d{8}-\\d{4}\\.xlsx$`));
    await expect(page.getByText(`Đã tải ${download.suggestedFilename()}`)).toBeVisible();
    const file = testInfo.outputPath(download.suggestedFilename());
    await download.saveAs(file);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(file);
    expect(wb.worksheets.map((ws) => ws.name)).toEqual(SHAPE.sheet_order);
    for (const shape of SHAPE.sheets) expect(rowValues(wb.getWorksheet(shape.title)!, 1), shape.title).toEqual(shape.header);

    const summary = wb.getWorksheet('Summary')!;
    const totals = Object.fromEntries(SHAPE.sheets[0]!.header.map((h, i) => [h, rowValues(summary, 2)[i]]));
    expect(totals).toMatchObject({ Collection: handle, Title: view.title, Products: view.total, 'Exported rows': listedRows });

    const detail = SHAPE.sheet_order.slice(1).map((name) => wb.getWorksheet(name)!);
    expect(detail.reduce((n, ws) => n + ws.actualRowCount - 1, 0)).toBe(listedRows);
    for (const ws of detail) {
      for (let r = 2; r <= ws.actualRowCount; r++) expect(rowValues(ws, r)[0], `${ws.name} row ${r}`).toBe(handle);
    }
  });
}
