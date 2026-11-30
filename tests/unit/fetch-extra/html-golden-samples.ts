// Run the TS parsers over the HTML / JSON bodies the Python tool cached and compare with what the Python parsers
// returned (`parsed.json`, scripts/python/export-html-samples.py). Shared by the committed small set and the local
// large set.

import fs from 'node:fs';
import path from 'node:path';
import { expect } from 'vitest';
import { parseDescription } from '@/lib/fetch/description-parse';
import { constructorHandle, parseCollectionBubbles, parseCollectionGridConfig, parsePdpHtml, siteLinkHandles } from '@/lib/fetch/html-parse';
import { normalizeProduct, normalizeProductJs } from '@/lib/fetch/product-normalize';
import { parseJsonExact } from '../../helpers/golden-fixtures';

type Expected = Record<string, unknown>;

export const readParsed = (dir: string): Record<string, Expected | Expected[]> =>
  parseJsonExact(fs.readFileSync(path.join(dir, 'parsed.json'), 'utf8')) as Record<string, Expected | Expected[]>;

const sorted = (set: Set<string>): string[] => [...set].sort();

/** The TS result for one sample, shaped like its `parsed.json` entry. */
export function parseSample(dir: string, key: string, expected: Expected): unknown {
  const [kind, ...rest] = key.split('/');
  const name = rest.join('/');
  const ext = kind === 'js' || kind === 'products-json' ? 'json' : 'html';
  const body = fs.readFileSync(path.join(dir, kind!, `${name}.${ext}`), 'utf8');
  const isCollection = kind === 'collection' || (kind === 'synthetic' && expected.kind === 'collection');
  if (isCollection) {
    const own = kind === 'collection' ? name : 'own-handle';
    return {
      ...(kind === 'synthetic' ? { kind: 'collection' } : {}),
      grid_config: parseCollectionGridConfig(body),
      bubbles: parseCollectionBubbles(body, own),
      bubbles_without_own_handle_filter: parseCollectionBubbles(body),
      site_link_handles: sorted(siteLinkHandles(body)),
    };
  }
  if (kind === 'home') return { site_link_handles: sorted(siteLinkHandles(body)) };
  if (kind === 'pdp') return parsePdpHtml(body);
  if (kind === 'synthetic') return { kind: 'pdp', ...parsePdpHtml(body) };
  const record = JSON.parse(body) as Record<string, unknown> & { handle: string };
  return { normalized: kind === 'js' ? normalizeProductJs(record) : normalizeProduct(record) };
}

/** Compare every sample; returns the number of samples compared per kind. */
export function expectParsedSamples(dir: string): Record<string, number> {
  const parsed = readParsed(dir);
  const counts: Record<string, number> = {};
  for (const [key, expected] of Object.entries(parsed)) {
    if (key.startsWith('_')) continue;
    const exp = expected as Expected;
    const got = parseSample(dir, key, exp) as Expected;
    const want = 'normalized' in exp ? { normalized: exp.normalized } : exp;
    expect(got, key).toEqual(want);
    const kind = key.split('/')[0]!;
    counts[kind] = (counts[kind] ?? 0) + 1;
  }
  const small = parsed as Record<string, Expected[]>;
  for (const c of small._constructor_handle_cases ?? []) {
    expect(constructorHandle(c.item as never), JSON.stringify(c.item)).toBe(c.handle);
  }
  for (const c of small._description_cases ?? []) {
    expect(parseDescription(c.html as string | null), JSON.stringify(c.html)).toEqual(c.parsed);
  }
  return counts;
}
