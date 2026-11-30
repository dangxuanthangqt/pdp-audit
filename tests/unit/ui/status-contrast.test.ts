import { describe, expect, it } from 'vitest';
import { STATUSES } from '@/lib/checks/model';
import { STATUS_META } from '@/lib/ui/status-meta';
import { contrast, readThemes, resolve } from './token-parser';

const { light, darkMedia, darkAttr } = readThemes();
const themes = {
  light,
  'dark (prefers-color-scheme)': { ...light, ...darkMedia },
  'dark (data-theme)': { ...light, ...darkAttr },
};

describe.each(Object.entries(themes))('colour contrast, %s theme (WCAG AA 4.5:1)', (_name, vars) => {
  it.each(STATUSES)('status %s: foreground on its tinted background', (status) => {
    const { fgToken, bgToken } = STATUS_META[status];
    expect(contrast(resolve(fgToken, vars), resolve(bgToken, vars))).toBeGreaterThanOrEqual(4.5);
  });

  // Every text/surface pairing the components use.
  const textPairs: Array<[string, string]> = [
    ['--color-foreground', '--color-background'],
    ['--color-foreground', '--color-surface'],
    ['--color-foreground-body', '--color-background'],
    ['--color-foreground-body', '--color-surface-muted'],
    ['--color-foreground-muted', '--color-background'],
    ['--color-foreground-muted', '--color-surface'],
    ['--color-on-primary', '--color-primary'],
    ['--color-on-primary', '--color-primary-hover'],
    ['--color-on-primary-tint', '--color-primary-tint'],
    ['--color-link', '--color-background'],
    ['--color-secondary', '--color-background'],
    ['--color-secondary', '--color-surface-muted'],
  ];
  it.each(textPairs)('text %s on %s', (fg, bg) => {
    expect(contrast(resolve(fg, vars), resolve(bg, vars))).toBeGreaterThanOrEqual(4.5);
  });

  // Non-text UI (control borders, focus ring) needs 3:1.
  it.each([
    ['--color-border-input', '--color-surface'],
    ['--color-focus-ring', '--color-background'],
  ])('non-text %s on %s >= 3:1', (fg, bg) => {
    expect(contrast(resolve(fg, vars), resolve(bg, vars))).toBeGreaterThanOrEqual(3);
  });
});

describe('status colours stay distinct from the brand', () => {
  it('FAIL does not reuse the brand red primary', () => {
    expect(resolve('--status-fail-fg', light)).not.toBe(resolve('--color-primary', light));
  });
  it('every status has its own foreground in light and dark', () => {
    const fgs = (vars: Record<string, string>) => new Set(STATUSES.map((s) => resolve(STATUS_META[s].fgToken, vars)));
    expect(fgs(light).size).toBe(STATUSES.length);
    expect(fgs({ ...light, ...darkAttr }).size).toBe(STATUSES.length);
  });
});
