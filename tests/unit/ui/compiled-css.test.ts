import { readFileSync } from 'node:fs';
import path from 'node:path';
import tailwind from '@tailwindcss/postcss';
import postcss, { type AtRule, type Container, type Declaration, type Root } from 'postcss';
import { beforeAll, describe, expect, it } from 'vitest';
import { ROOT, readTokens } from './token-parser';

// Compiles app/globals.css the way Next does, to prove the token wiring works in the real cascade:
// tokens.css defines the skill tokens (--primary, --surface…) unlayered at :root, @theme inline maps them to
// utilities under different names (--color-primary: var(--primary); W2: never a name pointing at itself).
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

  it('ships the light tokens and no dark theme (light only)', () => {
    expect(css).toMatch(/:root\s*\{[^}]*color-scheme: light;/);
    expect(css).toContain(`--primary: ${readTokens()['--primary']};`);
    expect(css).not.toMatch(/color-scheme: dark|prefers-color-scheme: dark/);
  });

  it('does not redefine a Tailwind default theme variable outside @layer theme (W1/W3)', () => {
    const tailwindDefaults = new Set<string>();
    compiled.walkDecls((d: Declaration) => {
      if (inThemeLayer(d.parent as Container)) tailwindDefaults.add(d.prop);
    });
    const clashes: string[] = [];
    compiled.walkDecls((d: Declaration) => {
      const rule = d.parent as Container & { selector?: string };
      if (!inThemeLayer(rule) && rule.selector === ':root' && tailwindDefaults.has(d.prop)) clashes.push(d.prop);
    });
    expect(clashes).toEqual([]);
  });

  it.each([
    '.bg-primary',
    '.text-primary-foreground',
    '.text-status-fail',
    '.bg-status-fail-bg',
    '.bg-surface',
    '.border-border',
    '.border-border-strong',
    '.border-border-control',
    '.text-muted-foreground',
    '.bg-muted',
    '.bg-danger-bg',
    '.shadow-modal',
    '.rounded-card',
    '.text-heading',
  ])(
    'generates the %s utility from tokens',
    (selector) => {
      expect(css).toContain(`${selector} {`);
    },
  );

  // Phase 11 removed the legacy aliases kept for pages built before the redesign; a new use must take the token name.
  it.each([
    '--color-foreground-muted',
    '--color-foreground-body',
    '--color-border-input',
    '--color-primary-tint',
    '--color-on-primary-tint',
    '--color-link:',
    '--color-scrim',
    '--font-heading',
    '--radius-button',
    '--radius-control',
    '.bg-card *',
  ])('no longer ships the legacy %s', (name) => {
    expect(css).not.toContain(name);
  });

  it('turns animation off under prefers-reduced-motion', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*animation-duration: 0\.01ms !important/);
  });
});
