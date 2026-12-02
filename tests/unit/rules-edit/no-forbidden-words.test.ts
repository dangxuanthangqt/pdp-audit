// Rule import and editing (plan 261202-0025): no user-visible text names the old tool or the port promise, and none
// describes starting the app from a .bat file or its console window (user decisions 02/12: the app moves to a server).
// Covers the plan's 7 message namespaces in both languages and the example rule files (public/rule-examples, phase 09).
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '@/messages/en/index.ts';
import vi from '@/messages/vi/index.ts';

const FORBIDDEN = /python|1:1|\.bat\b|cửa sổ đen|black window/i;
const NAMESPACES = ['ruleIssues', 'rulesEdit', 'rulesProfileEdit', 'rulesSharedEdit', 'rulesOdooNotes', 'rulesUndo', 'guideRuleFile'] as const;
const EXAMPLES_DIR = path.resolve('public/rule-examples');

type Tree = { [key: string]: string | Tree };
const leaves = (tree: Tree, prefix: string): string[] =>
  Object.entries(tree).flatMap(([k, v]) => (typeof v === 'string' ? [`${prefix}.${k}: ${v}`] : leaves(v, `${prefix}.${k}`)));

const filesUnder = (dir: string): string[] =>
  fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesUnder(path.join(dir, e.name)) : [path.join(dir, e.name)])) : [];

describe('rule import and editing: forbidden words', () => {
  it('the 7 namespaces exist in vi and en and never name the old tool, "1:1", a .bat file or its window', () => {
    for (const [locale, catalog] of [['vi', vi], ['en', en]] as const) {
      for (const ns of NAMESPACES) {
        const tree = (catalog as unknown as Record<string, Tree | undefined>)[ns];
        expect(tree, `${locale} ${ns}`).toBeTypeOf('object');
        expect(leaves(tree!, ns).filter((t) => FORBIDDEN.test(t)), locale).toEqual([]);
      }
    }
  });

  it('the example rule files never contain them either, and there are some to scan', () => {
    const files = filesUnder(EXAMPLES_DIR);
    expect(files.length).toBeGreaterThan(15);
    expect(files.filter((f) => FORBIDDEN.test(fs.readFileSync(f, 'utf8')))).toEqual([]);
  });

  it('the guard itself catches each forbidden form', () => {
    for (const text of ['Python', 'port 1:1', 'start.bat', 'cửa sổ đen', 'the black window']) expect(FORBIDDEN.test(text), text).toBe(true);
    expect(FORBIDDEN.test('Giá 12.99, tỉ lệ 1:2')).toBe(false);
  });
});
