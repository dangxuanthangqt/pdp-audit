// .env.example is the one place a user learns the settings: every variable the app, the worker or a script reads must
// be listed there (empty value = default).
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const SOURCES = ['lib', 'worker', 'scripts', 'app', 'components', 'proxy.ts'];
const SKIP = new Set([path.join(ROOT, 'scripts', 'python')]); // Python exporters, not the app

function files(entry: string): string[] {
  if (SKIP.has(entry)) return [];
  if (fs.statSync(entry).isFile()) return /\.tsx?$/.test(entry) ? [entry] : [];
  return fs.readdirSync(entry).flatMap((name) => files(path.join(entry, name)));
}

describe('.env.example', () => {
  it('lists every environment variable the code reads', () => {
    const read = new Set<string>();
    for (const file of SOURCES.flatMap((s) => files(path.join(ROOT, s)))) {
      for (const m of fs.readFileSync(file, 'utf8').matchAll(/\benv\.([A-Z][A-Z0-9_]+)/g)) read.add(m[1]!);
    }
    const listed = new Set([...fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8').matchAll(/^([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]!));
    expect(read.size).toBeGreaterThan(10);
    expect([...read].filter((v) => !listed.has(v)).sort()).toEqual([]);
  });
});
