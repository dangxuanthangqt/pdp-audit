import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ROOT, TOKENS_FILE, readThemes } from './token-parser';

const SCAN_DIRS = ['app', 'components', 'lib/ui', 'styles', 'tests/unit/ui'];
const EXT = /\.(ts|tsx|css|mdx)$/;
const SELF = path.join(ROOT, 'tests/unit/ui/no-raw-hex.test.ts');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const files = SCAN_DIRS.flatMap((d) => walk(path.join(ROOT, d))).filter((f) => EXT.test(f) && f !== TOKENS_FILE && f !== SELF);

// #rgb, #rgba, #rrggbb, #rrggbbaa not followed by a word char; and raw colour functions.
const HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
const COLOUR_FN = /\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/gi;

describe('colours come only from styles/tokens.css', () => {
  it('scans a meaningful number of files', () => {
    expect(files.length).toBeGreaterThan(30);
  });

  it('has no raw hex outside styles/tokens.css', () => {
    const hits = files.flatMap((f) => (readFileSync(f, 'utf8').match(HEX) ?? []).map((m) => `${path.relative(ROOT, f)}: ${m}`));
    expect(hits).toEqual([]);
  });

  it('has no raw rgb()/hsl()/oklch() colour functions outside styles/tokens.css', () => {
    const hits = files.flatMap((f) => (readFileSync(f, 'utf8').match(COLOUR_FN) ?? []).map((m) => `${path.relative(ROOT, f)}: ${m}`));
    expect(hits).toEqual([]);
  });

  it('the detector itself catches a hex colour (control)', () => {
    expect('color: #CE3537;'.match(HEX)).toEqual(['#CE3537']);
    expect('href="#main-content"'.match(HEX)).toBeNull();
  });

  it('every token referenced by app/globals.css exists in tokens.css or is defined there', () => {
    const css = readFileSync(path.join(ROOT, 'app/globals.css'), 'utf8');
    const { light } = readThemes();
    const defined = new Set([...Object.keys(light), ...[...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]!)]);
    const external = new Set(['--font-montserrat', '--font-fira-sans', '--font-fira-code']); // injected by next/font
    const missing = [...css.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]!).filter((n) => !defined.has(n) && !external.has(n));
    expect(missing).toEqual([]);
  });
});
