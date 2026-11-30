// lib/migrate/backup.ts: VACUUM INTO + integrity_check, file naming, keep-last-N pruning that only touches its own
// prefix, refusals, and a backup taken while another connection keeps writing (the worker) is consistent.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';
import { backupDatabase, BackupFailed, integrityCheck, pruneBackups } from '@/lib/migrate/backup';

let dir: string;
let h: DbHandle | undefined;
afterEach(() => {
  if (h) closeHandle(h);
  h = undefined;
  fs.rmSync(dir, { recursive: true, force: true });
});
function fresh(): DbHandle {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-backup-'));
  h = openDatabase(path.join(dir, 'pdp-audit.db'));
  h.sqlite.prepare("INSERT INTO meta(key, value) VALUES('catalog_refreshed_at', '2026-11-17T14:21:17')").run();
  return h;
}

describe('backupDatabase', () => {
  it('writes audit-YYYYMMDD-HHmmss.db that passes integrity_check and holds the data', () => {
    const db = fresh();
    const r = backupDatabase(db.sqlite, { dir: path.join(dir, 'backups'), now: '2026-11-30T22:05:07' });
    expect(path.basename(r.file)).toBe('audit-20261130-220507.db');
    expect(r.integrity).toBe('ok');
    expect(integrityCheck(r.file)).toBe('ok');
    const copy = new Database(r.file, { readonly: true });
    expect(copy.prepare("SELECT value FROM meta WHERE key='catalog_refreshed_at'").get()).toEqual({ value: '2026-11-17T14:21:17' });
    copy.close();
    // same second again: a new name, never an overwrite
    expect(path.basename(backupDatabase(db.sqlite, { dir: path.join(dir, 'backups'), now: '2026-11-30T22:05:07' }).file)).toBe('audit-20261130-220507-2.db');
  });

  it('keeps the newest N of its own prefix only', () => {
    const db = fresh();
    const b = path.join(dir, 'backups');
    fs.mkdirSync(b);
    fs.writeFileSync(path.join(b, 'pre-migrate-2026-11-01T00-00-00-1.db'), 'other prefix');
    fs.writeFileSync(path.join(b, 'notes.txt'), 'x');
    for (const s of ['01', '02', '03']) backupDatabase(db.sqlite, { dir: b, now: `2026-11-${s}T10:00:00`, keep: 5 });
    const r = backupDatabase(db.sqlite, { dir: b, now: '2026-11-04T10:00:00', keep: 2 });
    expect(r.removed.map((f) => path.basename(f))).toEqual(['audit-20261102-100000.db', 'audit-20261101-100000.db']);
    expect(fs.readdirSync(b).sort()).toEqual(['audit-20261103-100000.db', 'audit-20261104-100000.db', 'notes.txt', 'pre-migrate-2026-11-01T00-00-00-1.db']);
    expect(pruneBackups(b, 'audit', 1)).toHaveLength(1);
  });

  it('refuses an in-memory database, a bad prefix and a bad keep', () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-backup-'));
    h = openDatabase(':memory:');
    expect(() => backupDatabase(h!.sqlite, { dir })).toThrow(BackupFailed);
    const db = new Database(path.join(dir, 'x.db'));
    expect(() => backupDatabase(db, { dir, prefix: '../evil' })).toThrow(/invalid backup prefix/);
    expect(() => backupDatabase(db, { dir, keep: 0 })).toThrow(/keep/);
    db.close();
  });

  it('is consistent while another connection keeps writing (integrity_check ok every time)', async () => {
    const db = fresh();
    const stop = new SharedArrayBuffer(4);
    const worker = new Worker(new URL('./busy-writer.mjs', import.meta.url), { workerData: { file: db.file, stop } });
    const done = new Promise<{ written: number }>((resolve, reject) => {
      worker.on('message', (m: { written?: number }) => { if (m.written !== undefined) resolve({ written: m.written }); });
      worker.on('error', reject);
    });
    await new Promise<void>((resolve) => worker.once('message', () => resolve()));
    const rows: number[] = [];
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => setTimeout(r, 60));
      const r = backupDatabase(db.sqlite, { dir: path.join(dir, 'backups'), keep: 10 });
      const copy = new Database(r.file, { readonly: true });
      rows.push((copy.prepare('SELECT COUNT(*) AS n FROM jobs').get() as { n: number }).n);
      copy.close();
    }
    Atomics.store(new Int32Array(stop), 0, 1);
    const { written } = await done;
    await worker.terminate();
    expect(written).toBeGreaterThan(0);
    expect(rows.every((n) => n % 20 === 0)).toBe(true); // whole transactions only
    expect(rows.at(-1)!).toBeGreaterThan(0);
    expect(rows.at(-1)!).toBeLessThanOrEqual(written);
  });
});
