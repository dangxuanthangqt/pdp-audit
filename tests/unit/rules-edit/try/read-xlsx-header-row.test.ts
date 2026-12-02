// The header row of an export read without unpacking the workbook: the same cells the full reader gives for row 1, for the shapes
// a real export can have (shared strings, inline strings, gaps, numbers, rich text, entities), and a refusal for what is not a workbook.
import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { readXlsxHeaderRow } from '@/lib/rules/try/read-xlsx-header-row';
import { readFirstSheet } from '@/lib/sources/odoo-rows';
import { OdooFileUnreadable } from '@/lib/sources/odoo-source';
import { XlsxArchiveRejected } from '@/lib/sources/xlsx-archive-guard';
import { tempDirFactory } from '../../sources-extra/xlsx-helper';
import { craftZip } from '../../sources-extra/zip-crafter';

const tmp = tempDirFactory();
const same = async (file: string) => expect(await readXlsxHeaderRow(file)).toEqual((await readFirstSheet(file))[0]);

async function sheetFile(name: string, fill: (ws: ExcelJS.Worksheet) => void): Promise<string> {
  const file = path.join(tmp(), name);
  const wb = new ExcelJS.Workbook();
  fill(wb.addWorksheet('Sheet1'));
  await wb.xlsx.writeFile(file);
  return file;
}

describe('readXlsxHeaderRow', () => {
  it('reads the header of a plain export (shared strings) like the full reader', async () => {
    const file = await sheetFile('a.xlsx', (ws) => {
      ws.addRow(['ID', 'Internal Reference', 'Sales Price']);
      for (let i = 0; i < 200; i++) ws.addRow([`id-${i}`, `LP${i}`, i]);
    });
    expect(await readXlsxHeaderRow(file)).toEqual(['ID', 'Internal Reference', 'Sales Price']);
    await same(file);
  });

  it('keeps the position of a header after an empty cell, and reads numbers, entities and accents', async () => {
    const file = await sheetFile('b.xlsx', (ws) => {
      ws.getCell('A1').value = 'First';
      ws.getCell('C1').value = 'Tom & Jerry <3 "x"';
      ws.getCell('D1').value = 42;
      ws.getCell('E1').value = 'Tên sản phẩm';
      ws.addRow(['x']);
    });
    expect(await readXlsxHeaderRow(file)).toEqual(['First', null, 'Tom & Jerry <3 "x"', 42, 'Tên sản phẩm']);
    await same(file);
  });

  it('reads a rich text header cell as its plain text', async () => {
    const file = await sheetFile('c.xlsx', (ws) => {
      ws.getCell('A1').value = { richText: [{ text: 'Rich ' }, { font: { bold: true }, text: 'header' }] };
      ws.getCell('B1').value = 'Plain';
    });
    expect(await readXlsxHeaderRow(file)).toEqual(['Rich header', 'Plain']);
    await same(file);
  });

  it('reads inline strings (a workbook written without a shared strings table)', async () => {
    const file = path.join(tmp(), 'd.xlsx');
    const wb = new ExcelJS.stream.xlsx.WorkbookWriter({ filename: file, useSharedStrings: false });
    const ws = wb.addWorksheet('Sheet1');
    ws.addRow(['Alpha', 'Beta']).commit();
    ws.addRow(['one', 'two']).commit();
    await ws.commit();
    await wb.commit();
    expect(await readXlsxHeaderRow(file)).toEqual(['Alpha', 'Beta']);
    await same(file);
  });

  it('is the first row that has cells, and an empty first sheet has none', async () => {
    const file = await sheetFile('e.xlsx', (ws) => {
      ws.getCell('A3').value = 'Late header';
    });
    expect(await readXlsxHeaderRow(file)).toEqual(['Late header']);
    expect(await readXlsxHeaderRow(await sheetFile('f.xlsx', () => undefined))).toEqual([]);
  });

  it('reads the first sheet of a workbook with several', async () => {
    const file = path.join(tmp(), 'g.xlsx');
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet('One').addRow(['first-sheet']);
    wb.addWorksheet('Two').addRow(['second-sheet']);
    await wb.xlsx.writeFile(file);
    expect(await readXlsxHeaderRow(file)).toEqual(['first-sheet']);
  });

  it('a file that is not a workbook is unreadable, and a zip that declares a bomb is rejected by the archive guard', async () => {
    const dir = tmp();
    const text = path.join(dir, 'h.xlsx');
    fs.writeFileSync(text, 'not a zip at all, just some text to fill the file past the minimum size');
    await expect(readXlsxHeaderRow(text)).rejects.toBeInstanceOf(XlsxArchiveRejected);
    const bomb = path.join(dir, 'i.xlsx');
    fs.writeFileSync(bomb, craftZip([{ name: '[Content_Types].xml', declaredSize: 10 }, { name: 'xl/workbook.xml', declaredSize: 2 ** 31 }]));
    await expect(readXlsxHeaderRow(bomb)).rejects.toBeInstanceOf(XlsxArchiveRejected);
  });

  it('a workbook whose parts cannot be read is unreadable', async () => {
    const hollow = path.join(tmp(), 'j.xlsx');
    fs.writeFileSync(hollow, craftZip([{ name: '[Content_Types].xml', declaredSize: 10 }, { name: 'xl/workbook.xml', declaredSize: 10 }]));
    await expect(readXlsxHeaderRow(hollow)).rejects.toBeInstanceOf(OdooFileUnreadable);
  });
});
