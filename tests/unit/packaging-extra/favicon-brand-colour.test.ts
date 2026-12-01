// The favicon (Next file convention app/icon.svg, linked on every page by the root layout) uses the brand red token.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '../../..');

describe('app/icon.svg', () => {
  it('is an SVG filled with the --lp-red token of styles/tokens.css', () => {
    const svg = fs.readFileSync(path.join(ROOT, 'app', 'icon.svg'), 'utf8');
    const red = /--lp-red:\s*(#[0-9A-Fa-f]{6})/.exec(fs.readFileSync(path.join(ROOT, 'styles', 'tokens.css'), 'utf8'))?.[1];
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    expect(red).toBeDefined();
    expect(svg).toContain(`fill="${red}"`);
  });
});
