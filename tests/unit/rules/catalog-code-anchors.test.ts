// Every active catalog rule names the code that implements it as `<file>#<symbol>`. The file must exist and declare the
// symbol as `function <s>`, `const <s>` or a method `<s>(`, so a renamed or moved checker function fails here instead of
// leaving the catalog pointing at nothing.

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readCatalogYaml } from '@/lib/rules/sources/yaml/read-catalog-yaml';

const escape = (s: string): string => s.replace(/[$]/g, '\\$');

/** Does `text` declare `symbol` as a function, a const or a class method? */
function declares(text: string, symbol: string): boolean {
  const s = escape(symbol);
  const forms = [`\\bfunction\\s+${s}\\b`, `\\bconst\\s+${s}\\b`, `^\\s*(?:(?:public|private|protected|static|async|readonly)\\s+)*${s}\\s*(?:<[^>\\n]*>)?\\(`];
  return forms.some((f) => new RegExp(f, 'm').test(text));
}

describe('declares() (the anchor check itself)', () => {
  it('finds a function, a const and a method, and nothing else', () => {
    const text = 'export function alpha() {}\nexport const beta = () => 1;\nclass C {\n  private async gamma(x: number) {}\n  run() { return this.delta(1); }\n}\n';
    expect(['alpha', 'beta', 'gamma'].map((s) => declares(text, s))).toEqual([true, true, true]);
    expect(['delta', 'alph', 'run2', 'missing'].map((s) => declares(text, s))).toEqual([false, false, false, false]);
  });
});

describe('catalog code anchors', () => {
  const { rules } = readCatalogYaml();
  const active = rules.filter((r) => r.status === 'active');

  it('there are rules to check', () => {
    expect(active.length).toBeGreaterThan(30);
  });

  it.each(active.map((r) => [r.id, r.code] as const))('%s → %s exists in the code', (_id, code) => {
    const [file, symbol] = code.split('#') as [string, string];
    const abs = path.join(process.cwd(), file);
    expect(fs.existsSync(abs), `${file} does not exist`).toBe(true);
    expect(declares(fs.readFileSync(abs, 'utf8'), symbol), `${symbol} is not declared in ${file}`).toBe(true);
  });

  it('only checker code is named, never a test or a rule file', () => {
    for (const r of active) expect(r.code, r.id).toMatch(/^lib\/(checks|matching|views)\//);
  });
});
