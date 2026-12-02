import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { STATUSES } from '@/lib/checks/model';
import { STATUS_META } from '@/lib/ui/status-meta';
import { contrast, readTokens, resolve, ROOT, TOKENS_FILE } from './token-parser';

// The app is light only (user decision 2026-12-01): the two dark themes no longer exist, so they are no longer measured.
// That is a scope reduction, not a lower bar: text stays >= 4.5:1 and non-text UI >= 3:1 (WCAG 2.1 AA).
const vars = readTokens();
const ratio = (fg: string, bg: string) => contrast(resolve(fg, vars), resolve(bg, vars));

describe('colour contrast, light theme (WCAG AA 4.5:1 text)', () => {
  it.each(STATUSES)('status %s: foreground on its tinted background', (status) => {
    const { fgToken, bgToken } = STATUS_META[status];
    expect(ratio(fgToken, bgToken)).toBeGreaterThanOrEqual(4.5);
  });

  // Every text/surface pairing the components use (translucent fills are composited over the white surface).
  const textPairs: Array<[string, string]> = [
    ['--foreground', '--background'],
    ['--foreground', '--surface'],
    ['--foreground', '--secondary'],
    ['--foreground', '--button-hover-page'],
    ['--foreground', '--button-hover-surface'],
    ['--muted-foreground', '--background'],
    ['--muted-foreground', '--surface'],
    ['--muted-foreground', '--surface-hover'],
    // Mint sương: muted text and forest-green headings on every mint fill.
    ['--muted-foreground', '--background-glow'],
    ['--muted-foreground', '--item-hover'],
    ['--muted-foreground', '--secondary'],
    ['--muted-foreground', '--secondary-hover'],
    ['--muted-foreground', '--hero-from'],
    ['--muted-foreground', '--hero-to'],
    ['--heading', '--background'],
    ['--heading', '--surface'],
    ['--heading', '--secondary'],
    ['--heading', '--hero-from'],
    ['--heading', '--hero-to'],
    ['--foreground', '--hero-to'],
    ['--primary-foreground', '--primary'],
    ['--primary-foreground', '--primary-hover'],
    ['--primary-foreground', '--accent-to'], // Vivid gradient end of the primary button (P9: measure the lightest end)
    ['--danger', '--danger-bg'],
    ['--danger', '--danger-bg-hover'],
    ['--error-text', '--surface'],
    ['--error-strong', '--error-bg'],
    ['--success', '--success-bg'],
    ['--warning', '--warning-bg'],
    ['--neutral', '--neutral-bg'],
  ];
  it.each(textPairs)('text %s on %s', (fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  // Non-text UI (control borders, focus indicator, solid button edge) needs 3:1.
  it.each([
    ['--border-control', '--surface'],
    ['--border-focus', '--surface'],
    ['--border-focus', '--background'],
    ['--primary', '--background'],
    ['--primary', '--surface'],
  ])('non-text %s on %s >= 3:1', (fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(3);
  });
});

describe('status colours keep their meaning', () => {
  it('FAIL is the error red, distinct from the danger (delete) red and from the accent', () => {
    expect(resolve('--status-fail-fg', vars)).not.toBe(resolve('--danger', vars));
    expect(resolve('--status-fail-bg', vars)).not.toBe(resolve('--danger-bg', vars));
    expect(resolve('--status-fail-fg', vars)).not.toBe(resolve('--primary', vars));
  });
  it('PASS uses the fixed success green, never the accent (M7)', () => {
    expect(resolve('--status-pass-fg', vars)).toBe(resolve('--success', vars));
    expect(resolve('--status-pass-fg', vars)).not.toBe(resolve('--primary', vars));
  });
  it('uses at most the four status tones of M7, and statuses sharing a tone differ by icon', () => {
    const tones = new Set(STATUSES.map((s) => resolve(STATUS_META[s].fgToken, vars)));
    expect(tones.size).toBeLessThanOrEqual(4);
    expect(new Set(STATUSES.map((s) => STATUS_META[s].icon)).size).toBe(STATUSES.length);
  });
});

describe('light only', () => {
  const sources = [TOKENS_FILE, path.join(ROOT, '../design-system/pdp-audit/tokens.css'), path.join(ROOT, 'app/globals.css')];
  it.each(sources)('%s has no dark block and pins color-scheme: light', (file) => {
    let css: string;
    try {
      css = readFileSync(file, 'utf8');
    } catch {
      return; // the design-system/pdp-audit source lives outside the repo; the byte copy in styles/ is always checked
    }
    expect(css).not.toMatch(/prefers-color-scheme:\s*dark|data-theme\s*=\s*["']?dark|\.dark\b|\.force-dark|color-scheme:\s*dark|@custom-variant\s+dark/);
    if (file !== path.join(ROOT, 'app/globals.css')) expect(css).toMatch(/:root\s*\{\s*\/\*[^]*?\*\/\s*color-scheme:\s*light;/);
  });
});
