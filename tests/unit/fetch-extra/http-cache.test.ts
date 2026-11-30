import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterAll, expect, it } from 'vitest';
import { cachePath, readCache, writeCache } from '@/lib/fetch/http-cache';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-http-cache-'));
afterAll(() => fs.rmSync(TMP, { recursive: true, force: true }));
const dir = (): string => fs.mkdtempSync(path.join(TMP, 'c-'));

// Produced by the Python tool's own code: hashlib.sha1(path.encode("utf-8")), gzip.compress(text.encode("utf-8")).
const PY_PATH = '/products/café-card?x=1';
const PY_KEY = '381e812bfbff2c8273a087d9cbb6e0385b15b1a3';
const PY_GZ = 'H4sIAMiCDWsC/7PJKMnNsXNOTDu8UuHRjGaFRw1TFApSCmz0weJcAKchB6AfAAAA';
const PY_TEXT = '<html>Café ☃ — pdp</html>\n';

it('uses the Python layout: sha1(path), two-letter folder, .gz', () => {
  expect(cachePath('/c', PY_PATH)).toBe(path.join('/c', PY_KEY.slice(0, 2), `${PY_KEY}.gz`));
});

it('reads an entry written by the Python tool', () => {
  const d = dir();
  const file = cachePath(d, PY_PATH);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(PY_GZ, 'base64'));
  expect(readCache(d, PY_PATH, 3600)).toBe(PY_TEXT);
});

it('writes an entry Python can read (plain gzip of the UTF-8 text) and leaves no temp file', () => {
  const d = dir();
  writeCache(d, PY_PATH, PY_TEXT);
  const file = cachePath(d, PY_PATH);
  expect(gunzipSync(fs.readFileSync(file)).toString('utf8')).toBe(PY_TEXT);
  expect(fs.readdirSync(path.dirname(file))).toEqual([`${PY_KEY}.gz`]);
});

it('expires by file mtime and ignores the cache without a max age or a directory', () => {
  const d = dir();
  writeCache(d, '/a', 'text');
  expect(readCache(d, '/a', 3600)).toBe('text');
  expect(readCache(d, '/a', null)).toBeNull(); // no max age: always fetch
  expect(readCache(null, '/a', 3600)).toBeNull();
  const old = (Date.now() - 7200_000) / 1000;
  fs.utimesSync(cachePath(d, '/a'), old, old);
  expect(readCache(d, '/a', 3600)).toBeNull();
  expect(readCache(d, '/a', 86_400)).toBe('text');
});

it('treats a missing, truncated or non-gzip entry as a miss', () => {
  const d = dir();
  expect(readCache(d, '/none', 3600)).toBeNull();
  const file = cachePath(d, '/bad');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'not gzip');
  expect(readCache(d, '/bad', 3600)).toBeNull();
  fs.writeFileSync(file, Buffer.from(PY_GZ, 'base64').subarray(0, 12));
  expect(readCache(d, '/bad', 3600)).toBeNull();
});
