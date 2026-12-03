import { readdirSync } from 'node:fs';
import path from 'node:path';
import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser';
import { describe, expect, it } from 'vitest';
import en from '@/messages/en/index.ts';
import vi from '@/messages/vi/index.ts';

// The two catalogs must have exactly the same keys, every message must parse as ICU (with an `other` branch), use the same
// arguments and rich-text tags in both languages, and never format numbers itself, so switching to English can never show
// a raw key, drop a value or turn "1,240" into "1.240" (docs/i18n.md § Numbers in messages).

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out.set(full, value);
    else if (value && typeof value === 'object') for (const [k, v] of flatten(value, full)) out.set(k, v);
    else out.set(full, String(value)); // a non-string leaf: caught by the non-empty string check below
  }
  return out;
}

interface Shape {
  names: string[];
  /** ICU constructs that format a number by locale (`#`, `{n, number}`): banned, see decision 2 in plan 261201-1739. */
  localeNumbers: string[];
}

function shapeOf(message: string): Shape {
  const names = new Set<string>();
  const localeNumbers: string[] = [];
  const walk = (elements: MessageFormatElement[]): void => {
    for (const el of elements) {
      if (el.type === TYPE.pound) localeNumbers.push('#');
      if (el.type === TYPE.number) localeNumbers.push(`{${el.value}, number}`);
      if (el.type === TYPE.tag) names.add(`<${el.value}>`);
      else if (el.type !== TYPE.literal && el.type !== TYPE.pound) names.add(el.value);
      if (el.type === TYPE.plural || el.type === TYPE.select) for (const option of Object.values(el.options)) walk(option.value);
      if (el.type === TYPE.tag) walk(el.children);
    }
  };
  walk(parse(message, { requiresOtherClause: true }));
  return { names: [...names].sort(), localeNumbers };
}

const viFlat = flatten(vi as unknown as Tree);
const enFlat = flatten(en as unknown as Tree);
const all: [string, string][] = [...[...viFlat].map(([k, v]): [string, string] => [`vi:${k}`, v]), ...[...enFlat].map(([k, v]): [string, string] => [`en:${k}`, v])];

describe('message catalogs', () => {
  it('vi and en have the same keys', () => {
    expect([...enFlat.keys()].sort()).toEqual([...viFlat.keys()].sort());
  });

  it('every message is a non-empty string that parses as ICU and never formats a number itself', () => {
    for (const [key, value] of all) {
      expect(typeof value === 'string' && value.trim() !== '', key).toBe(true);
      expect(() => shapeOf(value), key).not.toThrow();
      expect(shapeOf(value).localeNumbers, `${key}: pass formatInteger(n) as a string argument instead`).toEqual([]);
    }
  });

  it('vi and en use the same arguments and tags, plural/select branches included', () => {
    for (const [key, value] of viFlat) expect(shapeOf(enFlat.get(key) ?? ''), key).toMatchObject({ names: shapeOf(value).names });
  });

  it('each index.ts lists every namespace file of its folder, under the same names', () => {
    for (const [locale, catalog] of [['vi', vi], ['en', en]] as const) {
      const files = readdirSync(path.join('messages', locale)).filter((f) => f.endsWith('.json'));
      const expected = files.map((f) => f.replace(/\.json$/, '').replace(/-(\w)/g, (_, c: string) => c.toUpperCase()));
      expect(Object.keys(catalog).sort(), locale).toEqual(expected.sort());
    }
  });
});

describe('shapeOf (the checker itself)', () => {
  it('collects arguments inside plural branches and rich-text tags', () => {
    expect(shapeOf('{n, plural, one {{shown} item in {name}} other {{shown} items}} <b>{who}</b>').names).toEqual(['<b>', 'n', 'name', 'shown', 'who']);
  });

  it('flags locale-formatted numbers and rejects bad ICU or a plural without other', () => {
    expect(shapeOf('{n, plural, other {# items}} {m, number}').localeNumbers).toEqual(['#', '{m, number}']);
    expect(() => shapeOf('{n, plural, one {x}}')).toThrow();
    expect(() => shapeOf('{broken')).toThrow();
  });
});

describe('guide catalogs (plan 261201-2156): /guide, the per-screen guide pages, /guide/rule-file and /guide/how-it-works', () => {
  // User decision 02/12: the app will move to a server, so the guide never says how it is started on one PC. And no
  // user-visible text names the old tool or the "1:1" port promise. The reader does not type commands either (phase 06 §4):
  // no command, no localhost, no source file name.
  const FORBIDDEN = /\.bat\b|cửa sổ đen|black window|python|1:1|\bnpm\b|\bnpx\b|\/check-images|localhost|\.tsx?\b|\.json\b/i;
  const guideNamespaces = (catalog: typeof vi | typeof en) => Object.keys(catalog).filter((ns) => ns === 'guide' || ns.startsWith('guideScreen') || ns === 'guideRuleFile' || ns === 'guideHowItWorks');

  it('cover /guide, the 12 guide pages, the rules-file guide and the how-it-works guide in both languages', () => {
    expect(guideNamespaces(vi)).toHaveLength(15);
    expect(guideNamespaces(en)).toEqual(guideNamespaces(vi));
  });

  it('never describe starting the app from a .bat file or its console window, name the old tool or give a command', () => {
    for (const [locale, catalog] of [['vi', vi], ['en', en]] as const) {
      const texts = guideNamespaces(catalog).flatMap((ns) => [...flatten((catalog as unknown as Record<string, Tree>)[ns]!, ns)].map(([key, text]) => `${key}: ${text}`));
      expect(texts.filter((t) => FORBIDDEN.test(t)), locale).toEqual([]);
    }
  });

  it('the guard itself catches each forbidden form', () => {
    for (const text of ['Start PDP Audit.bat', 'cửa sổ đen', 'Python', 'port 1:1', 'npm run dev', '/check-images x', 'localhost:3000', 'page.tsx']) {
      expect(FORBIDDEN.test(text), text).toBe(true);
    }
  });
});
