// The favicon (Next file convention app/icon.png, linked on every page by the root layout) and the sidebar mark
// (public/brand/lovepop-mark.png) are the official Lovepop heart-box mark, kept in its original red (DESIGN.md:
// logo from lovepop.com, not recoloured). Source: the lovepop.com favicon at 180 px.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const LOVEPOP_MARK_SHA256 = '58a53cbd6abc40d73c1aa0e4ba1959f6407a562417807f3d4a260da63c807ee1';

const sha256 = (file: string) => createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex');

describe('Lovepop mark', () => {
  it('is the favicon and the only app icon', () => {
    expect(sha256('app/icon.png')).toBe(LOVEPOP_MARK_SHA256);
    // A second icon file would make Next link two favicons with different art.
    expect(fs.existsSync(path.join(ROOT, 'app', 'icon.svg'))).toBe(false);
  });

  it('is served for the sidebar from public/brand', () => {
    expect(sha256('public/brand/lovepop-mark.png')).toBe(LOVEPOP_MARK_SHA256);
  });
});
