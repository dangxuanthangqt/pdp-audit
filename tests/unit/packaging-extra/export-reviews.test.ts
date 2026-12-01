// scripts/export-reviews.ts (rollback aid, phase 10): reviews, Done and image feedback made in the app, as CSV that
// Excel opens (UTF-8 BOM, CRLF), read-only, optionally only what changed since the cutover.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { csvTable, readRollbackExport } from '@/scripts/export-reviews/rollback-csv';
import { useTempDb } from '../db/helpers/temp-db';

describe('csvTable', () => {
  it('quotes when needed, BOM + CRLF for Excel, and defuses cells Excel would run as a formula', () => {
    const text = csvTable(['a', 'b'], [['x, "y"', 'line\nbreak'], ['=1+1', null], ['-5% off', 3]]);
    expect(text).toBe('﻿a,b\r\n"x, ""y""","line\nbreak"\r\n\'=1+1,\r\n\'-5% off,3\r\n');
  });
});

describe('readRollbackExport', () => {
  const temp = useTempDb();
  const seed = () => {
    const h = temp.open();
    h.sqlite.exec(`
      INSERT INTO products(handle, sku, title) VALUES ('moose', 'LP1', 'Moose'), ('plain', NULL, 'No SKU');
      INSERT INTO reviews(product_key, check_item, review_status, note, status_at_review, rule_wrong, reviewer, updated_at)
        VALUES ('LP1', 'price', 'NEEDS_FIX', 'ask Vi', 'FAIL', 0, NULL, '2026-11-10T09:00:00'),
               ('plain', 'name_spelling', 'OK', 'đúng chính tả', 'MANUAL', 1, 'Vi', '2026-12-05T10:00:00');
      INSERT INTO signoffs(sku, done_at, note) VALUES ('LP1', '2026-12-06T08:00:00', NULL), ('plain', '2026-11-01T08:00:00', NULL);
      INSERT INTO image_checks(handle, result, checked_at, feedback) VALUES ('moose', '{}', '2026-12-01T00:00:00',
        '[{"check_key":"cover","verdict":"incorrect","note":"wrong card","prompt_version":"v1","result_checked_at":"2026-12-01T00:00:00","at":"2026-12-07T09:00:00"},
          {"bad":"entry"}]'),
        ('plain', '{}', NULL, 'not json');`);
    return h;
  };

  it('everything, with the handle and title of each product key; unreadable feedback is skipped', () => {
    const r = readRollbackExport(seed().sqlite, null);
    expect(r.reviews.rows.map((x) => x.slice(0, 5))).toEqual([
      ['LP1', 'moose', 'Moose', 'price', 'NEEDS_FIX'],
      ['plain', 'plain', 'No SKU', 'name_spelling', 'OK'],
    ]);
    expect(r.signoffs.rows.map((x) => x.slice(0, 3))).toEqual([['plain', 'plain', 'No SKU'], ['LP1', 'moose', 'Moose']]);
    expect(r.imageFeedback.rows).toEqual([['moose', 'cover', 'incorrect', 'wrong card', 'v1', '2026-12-01T00:00:00', '2026-12-07T09:00:00']]);
  });

  it('--since keeps only what was written at or after that time', () => {
    const r = readRollbackExport(seed().sqlite, '2026-12-01');
    expect(r.reviews.rows.map((x) => x[0])).toEqual(['plain']);
    expect(r.signoffs.rows.map((x) => x[0])).toEqual(['LP1']);
    expect(r.imageFeedback.rows).toHaveLength(1);
  });
});

describe('scripts/export-reviews.ts (real process)', () => {
  const temp = useTempDb();
  const dirs: string[] = [];
  afterAll(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

  it('writes three CSV files, leaves the database untouched, refuses a bad --since', () => {
    const dir = temp.newDir();
    const file = path.join(dir, 'pdp-audit.db');
    const h = openDatabase(file);
    h.sqlite.prepare("INSERT INTO reviews(product_key, check_item, review_status, updated_at) VALUES ('LP9', 'price', 'OK', '2026-12-02T10:00:00')").run();
    closeHandle(h); // the last connection closing checkpoints the WAL into the file
    const before = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    const out = path.join(dir, 'export folder');
    dirs.push(out);
    const run = (...args: string[]) =>
      spawnSync(process.execPath, ['--import', 'tsx', path.join(process.cwd(), 'scripts', 'export-reviews.ts'), ...args], {
        env: { ...process.env, PDP_DATA_DIR: dir }, encoding: 'utf8',
      });
    const ok = run('--out', out, '--since', '2026-12-01');
    expect([ok.status, ok.stdout]).toEqual([0, expect.stringMatching(/reviews\.csv: 1 row/)]);
    expect(fs.readdirSync(out).sort()).toEqual(['image-feedback.csv', 'reviews.csv', 'signoffs.csv']);
    expect(fs.readFileSync(path.join(out, 'reviews.csv'), 'utf8')).toMatch(/^﻿product_key,handle,title,check_item,/);
    expect(createHash('sha256').update(fs.readFileSync(file)).digest('hex')).toBe(before);
    expect(run('--since', 'yesterday').status).toBe(2);
  }, 60_000);
});
