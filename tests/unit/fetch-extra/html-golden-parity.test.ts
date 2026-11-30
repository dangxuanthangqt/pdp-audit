// 100% of the HTML / JSON samples must parse to what the Python parsers returned. The small set is committed; the
// large set (every cached sample of the Python tool) exists only on a machine that ran scripts/python.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GOLDEN_DIR } from '../../helpers/golden-fixtures';
import { expectParsedSamples } from './html-golden-samples';

const SMALL = path.join(GOLDEN_DIR, 'html-samples-small');
const LARGE = path.join(GOLDEN_DIR, 'large', 'html-samples');

describe('HTML parsers vs the Python output', () => {
  it('committed small set: pdp, collection, js, products-json and synthetic pages', () => {
    const counts = expectParsedSamples(SMALL);
    expect(Object.keys(counts).sort()).toEqual(['collection', 'js', 'pdp', 'products-json', 'synthetic']);
    expect(counts.synthetic).toBeGreaterThanOrEqual(20);
  });

  it.skipIf(!fs.existsSync(path.join(LARGE, 'parsed.json')))('local large set: every cached sample of the Python tool', () => {
    const counts = expectParsedSamples(LARGE);
    expect(counts.home).toBe(1);
    expect(counts.pdp).toBeGreaterThanOrEqual(40);
  }, 120_000);
});
