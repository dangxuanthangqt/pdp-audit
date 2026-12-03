// Group D review suggestions on the server side: S2 holiday sources never write the lovepop.com 429 log, S3 the CLI and
// the web queue the same Odoo reload as one job, S4 the access report says when only the tool sent the secret header,
// S5 the newest Odoo export wins between an upload and a hand-dropped file (Python "newest file wins"), S10 backups are
// pruned by the time in their name, not by text order.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { getDbHandle } from '@/lib/db/client';
import { rateLimitLogPath } from '@/lib/fetch/fetch-config';
import { RateLimited } from '@/lib/fetch/http-errors';
import { checkAccessReport } from '@/lib/jobs/check-access';
import { enqueueUnique } from '@/lib/jobs/enqueue';
import { pruneBackups } from '@/lib/migrate/backup';
import { CRASHED_KEY, currentOdooSource } from '@/lib/scan/odoo-sources';
import { createHolidayClient } from '@/lib/season/holiday-providers';
import { statusResponse, noSleep } from '../../helpers/http-fakes';
import { exec, setMeta, tmpPathFixture } from '../../helpers/memory-db';

const tmp = tmpPathFixture();
const ENV = ['CF_SECRET_HEADER_NAME', 'CF_SECRET_HEADER_VALUE', 'LOVEPOP_BASE_URL'] as const;
afterEach(() => {
  for (const k of ENV) delete process.env[k];
});

describe('S2 holiday sources and the 429 evidence log', () => {
  it('a 429 from a holiday source is not written to the lovepop.com log', async () => {
    tmp.useAppDb();
    const client = createHolidayClient('https://calendar.google.com', { fetch: async () => statusResponse(429), sleep: noSleep, maxRetries: 0 });
    await expect(client.getText('/calendar/ical/x/public/basic.ics')).rejects.toBeInstanceOf(RateLimited);
    expect(fs.existsSync(rateLimitLogPath())).toBe(false);
  });
});

describe('S3 one Odoo reload job whoever asks', () => {
  it('the web shape {force} and the CLI shape {force, upload: null} are the same job', () => {
    tmp.useAppDb();
    const h = getDbHandle();
    expect(enqueueUnique(h, 'odoo-load', { force: false }).status).toBe('created');
    expect(enqueueUnique(h, 'odoo-load', { force: false, upload: null }).status).toBe('duplicate');
    expect(enqueueUnique(h, 'odoo-load', { force: true, upload: null }).status).toBe('created');
    expect(enqueueUnique(h, 'scan', { handle: 'x' }).status).toBe('created');
    expect(enqueueUnique(h, 'scan', { handle: 'x', fetchPdp: true, only: null }).status).toBe('duplicate');
    expect(enqueueUnique(h, 'scan', { handle: 'x', offline: false, gridId: null, fetchPdp: true, only: null }).status).toBe('duplicate'); // queued before offline scans were removed
  });
});

describe('S4 check-access and the secret header', () => {
  const probe = { fetch: async () => statusResponse(200), run: async () => ({ stdout: 'HTTP/2 403\nserver: cloudflare\n', stderr: '' }), platform: 'linux' as const };

  it('says the system client went without the secret header, never prints its value', async () => {
    tmp.useAppDb();
    Object.assign(process.env, { LOVEPOP_BASE_URL: 'https://www.lovepop.com', CF_SECRET_HEADER_NAME: 'X-Audit-Key', CF_SECRET_HEADER_VALUE: 's3cr3t-value' });
    const text = (await checkAccessReport(getDbHandle(), probe, '2026-12-01')).join('\n');
    expect(text).toContain('with the Cloudflare secret header');
    expect(text).toMatch(/curl.*sent WITHOUT the secret header/s);
    expect(text).not.toContain('s3cr3t-value');
  });

  it('without a secret header the report has no such note', async () => {
    tmp.useAppDb();
    expect((await checkAccessReport(getDbHandle(), probe, '2026-12-01')).join('\n')).not.toContain('secret header');
  });
});

describe('S5 the newest Odoo export wins', () => {
  function setup(uploadAge: number, droppedAge: number) {
    const file = tmp.useAppDb();
    const data = path.dirname(file);
    const h = getDbHandle();
    const up = path.join(data, 'odoo', 'uploads', 'up-1.xlsx');
    const drop = path.join(data, 'drop', 'Product_product.template_2026-11-30.xlsx');
    for (const [f, age] of [[up, uploadAge], [drop, droppedAge]] as const) {
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, 'x');
      const t = new Date(Date.now() - age * 3_600_000);
      fs.utimesSync(f, t, t);
    }
    exec(h, "INSERT INTO odoo_imports(stored_path, original_name, uploaded_at, status) VALUES ('odoo/uploads/up-1.xlsx', 'export.xlsx', '2026-11-30T10:00:00', 'valid')");
    return { h, dropDir: path.dirname(drop) };
  }

  it('a dropped file newer than the latest valid upload is used', () => {
    const s = setup(5, 1);
    expect(currentOdooSource(s.h, s.dropDir)).toMatchObject({ importId: null });
    expect(currentOdooSource(s.h, s.dropDir)!.source.describe()[0]).toBe('Product_product.template_2026-11-30.xlsx');
  });

  it('an older dropped file is not', () => {
    const s = setup(1, 5);
    expect(currentOdooSource(s.h, s.dropDir)).toMatchObject({ importId: 1 });
  });

  it('a newer dropped file that crashed the worker before loses to the upload', () => {
    const s = setup(5, 1);
    const [name, date] = currentOdooSource(s.h, s.dropDir)!.source.describe();
    setMeta(s.h, CRASHED_KEY, `${name}|${date}`);
    expect(currentOdooSource(s.h, s.dropDir)).toMatchObject({ importId: 1 });
  });
});

describe('S10 pruning backups', () => {
  it('keeps the newest by the time in the name (and the -n suffix), not by text order', () => {
    const dir = tmp.tmpPath();
    const names = ['audit-20261130-101500.db', 'audit-20261130-101500-2.db', 'audit-20261130-101500-10.db', 'audit-20261129-235959.db', 'other.db'];
    for (const n of names) fs.writeFileSync(path.join(dir, n), 'x');
    const removed = pruneBackups(dir, 'audit', 2).map((f) => path.basename(f)).sort();
    expect(removed).toEqual(['audit-20261129-235959.db', 'audit-20261130-101500.db']);
    expect(fs.readdirSync(dir).sort()).toEqual(['audit-20261130-101500-10.db', 'audit-20261130-101500-2.db', 'other.db']);
  });
});
