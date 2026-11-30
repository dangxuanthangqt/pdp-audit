import { readFileSync } from 'node:fs';
import path from 'node:path';
import tailwind from '@tailwindcss/postcss';
import postcss, { type AtRule, type Container, type Declaration, type Root } from 'postcss';
import { beforeAll, describe, expect, it } from 'vitest';
import { ROOT, readThemes } from './token-parser';

// Compiles app/globals.css the way Next does, to prove the token wiring works in the real cascade:
// tokens.css defines --color-primary (unlayered), and Tailwind's @theme inline re-declares the same
// names inside `@layer theme`. Unlayered CSS always beats layered CSS, so the tokens must win.
const FILE = path.join(ROOT, 'app/globals.css');
let compiled: Root;
let css: string;

beforeAll(async () => {
  const result = await postcss([tailwind()]).process(readFileSync(FILE, 'utf8'), { from: FILE });
  css = result.css;
  compiled = postcss.parse(css);
}, 60_000);

const inThemeLayer = (node: Container | undefined): boolean => {
  for (let n: Container | undefined = node; n; n = n.parent as Container | undefined) {
    if (n.type === 'atrule' && (n as AtRule).name === 'layer' && (n as AtRule).params === 'theme') return true;
  }
  return false;
};

describe('compiled globals.css', () => {
  it('only declares self-referencing token aliases inside @layer theme (they lose to tokens.css)', () => {
    const offenders: string[] = [];
    compiled.walkDecls((d: Declaration) => {
      if (d.value.trim() === `var(${d.prop})` && !inThemeLayer(d.parent as Container)) offenders.push(d.prop);
    });
    expect(offenders).toEqual([]);
  });

  it('every self-referencing alias has a real unlayered definition from tokens.css', () => {
    const real = new Set<string>();
    compiled.walkDecls((d: Declaration) => {
      if (!inThemeLayer(d.parent as Container) && d.value.trim() !== `var(${d.prop})`) real.add(d.prop);
    });
    const missing: string[] = [];
    compiled.walkDecls((d: Declaration) => {
      if (d.value.trim() === `var(${d.prop})` && !real.has(d.prop)) missing.push(d.prop);
    });
    expect(missing).toEqual([]);
  });

  it('keeps the dark theme overrides from tokens.css', () => {
    const { darkAttr } = readThemes();
    for (const name of ['--color-background', '--status-fail-fg']) expect(css).toContain(`${name}: ${darkAttr[name]}`);
  });

  it.each(['.bg-primary', '.text-primary-foreground', '.text-status-fail', '.bg-status-fail-bg', '.rounded-button', '.border-border', '.bg-muted', '.font-heading'])(
    'generates the %s utility from tokens',
    (selector) => {
      expect(css).toContain(`${selector} {`);
    },
  );

  it('turns animation off under prefers-reduced-motion', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*animation-duration: 0\.01ms !important/);
  });
});
