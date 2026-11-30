// Shared fixtures of tests/test_web.py: `conn` (seeded file DB), `client` (the app's own DB, checked), Excel reading.
import path from 'node:path';
import ExcelJS from 'exceljs';
import { closeHandle, type DbHandle } from '@/lib/db/client';
import { seedWeb } from '../../helpers/builders';
import { tmpPathFixture } from '../../helpers/memory-db';
import { portedModule } from '../../helpers/ported-module';

/** conftest no_holiday_network: default holiday providers = offline calendar rules only (no network). */
process.env.PDP_HOLIDAYS_OFFLINE = '1';

export const tmp = tmpPathFixture();

/** @pytest.fixture conn: db.connect(tmp_path / "t.db") + seed. */
export function seededConn(): DbHandle {
  const c = tmp.connect(path.join(tmp.tmpPath(), 't.db'));
  seedWeb(c);
  return c;
}

/** @pytest.fixture client: the app DB (env PDP_DATA_DIR) seeded and checked; returns its path. */
export async function appDb(): Promise<string> {
  const file = tmp.useAppDb();
  const c = tmp.connect(file);
  seedWeb(c);
  await (await portedModule('lib/scan/check-collection.ts')).checkCollection(c, 'xmas');
  closeHandle(c);
  return file;
}

export const filters = async (over = {}) => ({ ...(await portedModule('lib/views/filters.ts')).DEFAULT_FILTERS, ...over });
export const productRow = async (conn: DbHandle, handle: string) =>
  (await portedModule('lib/scan/product-store.ts')).productRow(conn, handle)!;

/** openpyxl load_workbook(io.BytesIO(data)). */
export async function loadWorkbook(data: ArrayBuffer | Buffer): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data as ArrayBuffer);
  return wb;
}
export const sheetNames = (wb: ExcelJS.Workbook): string[] => wb.worksheets.map((w) => w.name);
/** ws.iter_rows(min_row=..., values_only=True): zero-based value tuples. */
export function rowValues(ws: ExcelJS.Worksheet, minRow = 1): unknown[][] {
  const out: unknown[][] = [];
  for (let r = minRow; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    out.push(Array.from({ length: ws.columnCount }, (_, i) => row.getCell(i + 1).value ?? null));
  }
  return out;
}

/** TestClient JSON request to a route handler. */
export const jsonRequest = (url: string, body: unknown, method = 'POST'): Request =>
  new Request(new URL(url, 'http://127.0.0.1:3000'), { method, body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
export const getRequest = (url: string): Request => new Request(new URL(url, 'http://127.0.0.1:3000'));
export const noParams = { params: Promise.resolve({}) };
