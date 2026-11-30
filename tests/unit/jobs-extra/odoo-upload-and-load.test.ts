// Decision W1: the upload route stores the file under the data dir and runs only the archive guard, then queues an
// `odoo-load` job; the worker validates, records `odoo_imports` and loads. A bad file ends the job `failed` with a
// clear message and no valid import row (XlsxArchiveRejected / OdooFileUnreadable are caught).
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { POST } from '@/app/api/sources/odoo/upload/route';
import { getDbHandle } from '@/lib/db/client';
import { enqueueJob, getJob } from '@/lib/db/jobs-repo';
import { getDataDir } from '@/lib/db/paths';
import { odooImports } from '@/lib/db/schema/odoo';
import { ODOO_LOADING_KEY } from '@/lib/scan/odoo-load';
import { uploadsDir } from '@/lib/scan/odoo-upload-paths';
import { createWorker } from '@/worker/index';
import { makeOdooLoadJob } from '@/worker/jobs/odoo-load';
import { all, getMeta, scalar, setMeta, tmpPathFixture } from '../../helpers/memory-db';
import { writeExport } from '../sources-extra/xlsx-helper';
import { craftZip } from '../sources-extra/zip-crafter';
import { countingStorefront, testJobDeps } from '../scan-extra/migrated-db-fixture';

const tmp = tmpPathFixture();
beforeEach(() => void tmp.useAppDb());
const active = { shopify_status: 'Active', sales_channels: 'Online Store' };
const NAME = 'Product_product.template_2026-11-11.xlsx';

async function goodWorkbook(): Promise<Buffer> {
  const f = path.join(tmp.tmpPath(), 'src.xlsx');
  await writeExport(f, [{ record_id: '1', sku: 'LP2', ...active }, { record_id: '2', sku: 'LP1', ...active }, { record_id: '3', sku: 'LP3', shopify_status: 'Draft' }]);
  return fs.readFileSync(f);
}

/** A multipart request exactly as a browser sends it (Content-Length set). */
async function uploadRequest(bytes: Buffer, name: string, headers: Record<string, string> = {}): Promise<Request> {
  const form = new FormData();
  form.append('file', new File([new Uint8Array(bytes)], name));
  const encoded = new Response(form);
  const body = Buffer.from(await encoded.arrayBuffer());
  return new Request('http://127.0.0.1:3000/api/sources/odoo/upload', {
    method: 'POST', body, headers: { 'content-type': encoded.headers.get('content-type')!, 'content-length': String(body.length), ...headers },
  });
}

const runOdooJob = async () =>
  createWorker({ handle: getDbHandle(), handlers: { 'odoo-load': makeOdooLoadJob(testJobDeps(() => countingStorefront([]).sf)) }, pollMs: 5, heartbeatMs: 60_000, log: () => undefined }).tick();
const imports = () => all(getDbHandle(), 'SELECT status, original_name, row_count, active_online_count, loaded_at, warnings FROM odoo_imports ORDER BY id');

describe('upload route → odoo-load job', () => {
  it('stores the file under <data>/odoo/uploads, queues the job; the worker validates, records and loads it in file order', async () => {
    const res = await POST(await uploadRequest(await goodWorkbook(), NAME));
    expect(res.status).toBe(202);
    const { job } = (await res.json()) as { job: { id: number; type: string; payload: { upload: { storedPath: string; originalName: string } } } };
    expect(job.type).toBe('odoo-load');
    expect(job.payload.upload.storedPath).toMatch(/^odoo\/uploads\/\d{8}-\d{6}-[0-9a-f]{6}-Product_product\.template_2026-11-11\.xlsx$/);
    expect(fs.existsSync(path.join(getDataDir(), job.payload.upload.storedPath))).toBe(true);
    expect(imports()).toEqual([]); // the route never parses the workbook nor writes odoo_imports

    expect(await runOdooJob()).toBe(true);
    expect(getJob(getDbHandle().db, job.id)).toMatchObject({ status: 'done', error: null });
    const [row] = imports();
    expect(row).toMatchObject({ status: 'valid', original_name: NAME, row_count: 3, active_online_count: 2 });
    expect(row!.loaded_at).toBe(getMeta(getDbHandle(), 'odoo_loaded_at'));
    expect(all(getDbHandle(), 'SELECT sku FROM odoo_products ORDER BY rowid').map((r) => r.sku)).toEqual(['LP2', 'LP1', 'LP3']);
    expect(getMeta(getDbHandle(), 'odoo_source')).toBe(path.basename(job.payload.upload.storedPath));
  });

  it('refuses a wrong name, a declared-size zip bomb (stored copy removed), an oversized body, a missing length, a cross-site post', async () => {
    expect((await POST(await uploadRequest(await goodWorkbook(), 'export.csv'))).status).toBe(400);
    const bomb = craftZip([{ name: '[Content_Types].xml', declaredSize: 10 }, { name: 'xl/workbook.xml', declaredSize: 900 * 1024 * 1024 }]);
    const refused = await POST(await uploadRequest(bomb, NAME));
    expect(refused.status).toBe(400);
    expect(((await refused.json()) as { error: string }).error).toMatch(/too large/);
    expect(fs.existsSync(uploadsDir()) ? fs.readdirSync(uploadsDir()) : []).toEqual([]);
    expect((await POST(await uploadRequest(Buffer.alloc(10), NAME, { 'content-length': String(60 * 1024 * 1024) }))).status).toBe(413);
    const noLength = new Request('http://127.0.0.1:3000/api/sources/odoo/upload', { method: 'POST', body: 'x' });
    expect((await POST(noLength)).status).toBe(411);
    expect((await POST(await uploadRequest(await goodWorkbook(), NAME, { origin: 'https://evil.example' }))).status).toBe(403);
    expect(scalar(getDbHandle(), 'SELECT COUNT(*) FROM jobs')).toBe(0);
  });
});

it('an upload first rejects an earlier upload whose load killed the worker', async () => {
  fs.mkdirSync(uploadsDir(), { recursive: true });
  fs.writeFileSync(path.join(uploadsDir(), 'old.xlsx'), await goodWorkbook());
  getDbHandle().db.insert(odooImports).values({ storedPath: 'odoo/uploads/old.xlsx', originalName: 'old.xlsx', uploadedAt: '2026-11-29T10:00:00', status: 'valid' }).run();
  setMeta(getDbHandle(), ODOO_LOADING_KEY, JSON.stringify({ source: 'old.xlsx', date: '2026-11-29T10:00:00' })); // the worker died loading it
  expect((await POST(await uploadRequest(await goodWorkbook(), NAME))).status).toBe(202);
  await runOdooJob();
  expect(imports().map((r) => [r.original_name, r.status])).toEqual([['old.xlsx', 'rejected'], [NAME, 'valid']]);
  expect(getMeta(getDbHandle(), ODOO_LOADING_KEY)).toBeNull();
});

describe('odoo-load job with a bad file (route guard bypassed)', () => {
  const queueUpload = (bytes: Buffer, name = NAME) => {
    fs.mkdirSync(uploadsDir(), { recursive: true });
    fs.writeFileSync(path.join(uploadsDir(), `x-${name}`), bytes);
    return enqueueJob(getDbHandle().db, { type: 'odoo-load', payload: { force: false, upload: { storedPath: `odoo/uploads/x-${name}`, originalName: name, uploadedAt: '2026-11-30T10:00:00' } } });
  };

  it.each([
    ['not a zip', Buffer.from('this is not an xlsx file at all, just text'), /not a zip archive/],
    ['a zip with the workbook parts but no readable workbook', craftZip([{ name: '[Content_Types].xml', declaredSize: 10 }, { name: 'xl/workbook.xml', declaredSize: 10 }]), /not a readable \.xlsx workbook/],
  ])('%s → failed with a clear message, a rejected row, no valid row, nothing loaded', async (_what, bytes, message) => {
    const id = queueUpload(bytes);
    await runOdooJob();
    const job = getJob(getDbHandle().db, id)!;
    expect(job.status).toBe('failed');
    expect(job.error).toMatch(/^Odoo export rejected: /);
    expect(job.error).toMatch(message);
    expect(job.error).not.toContain(getDataDir()); // no path in a message the UI shows
    expect(imports().map((r) => r.status)).toEqual(['rejected']);
    expect(scalar(getDbHandle(), 'SELECT COUNT(*) FROM odoo_products')).toBe(0);
  });

  it('refuses a payload path outside the uploads folder', async () => {
    const id = enqueueJob(getDbHandle().db, { type: 'odoo-load', payload: { force: false, upload: { storedPath: '../outside.xlsx', originalName: NAME, uploadedAt: 'now' } } });
    await runOdooJob();
    expect(getJob(getDbHandle().db, id)).toMatchObject({ status: 'failed', error: 'Odoo upload path is outside the uploads folder' });
  });
});
