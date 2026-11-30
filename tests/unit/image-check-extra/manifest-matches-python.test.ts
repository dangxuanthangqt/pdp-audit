// Phase 09 success criterion: for the same input, the app's manifest.json equals the Python tool's except created_at,
// the absolute paths and the added top-level prompt_version (text compared byte for byte: json.dumps indent=2,
// ensure_ascii=False), and the manifest parts equal the split script's. Same requests, retries and pauses. No network.
import fs from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { writeParts } from '@/lib/image-check/batch-files';
import { buildBatch } from '@/lib/image-check/manifest';
import { PROMPT_VERSION } from '@/lib/image-check/prompt-version';
import { tmpPathFixture } from '../../helpers/memory-db';
import { expected, input, normaliseTsManifest, parityCdn, seedParity } from './manifest-parity-fixture';

const tmp = tmpPathFixture();

it('manifest.json and its parts equal Python build_batch + split for the same input', async () => {
  const dir = tmp.tmpPath();
  const h = tmp.connect(path.join(dir, 't.db'));
  seedParity(h);
  const requested: string[] = [];
  const sleeps: number[] = [];
  const m = await buildBatch(h, input.collection, { fetch: parityCdn(requested), sleep: (s) => void sleeps.push(s), batchRoot: path.join(dir, 'q') });
  const text = fs.readFileSync(m.manifest_path, 'utf8');
  expect(JSON.parse(text).prompt_version).toBe(PROMPT_VERSION);
  expect(normaliseTsManifest(text, path.dirname(m.manifest_path))).toBe(expected.manifest_text);
  expect(m.skipped).toEqual(expected.skipped);
  expect(requested).toEqual(expected.requested);
  expect(sleeps).toEqual(expected.sleeps);
  const parts = writeParts(path.dirname(m.manifest_path), JSON.parse(text), 3);
  expect(parts.map((p) => [p.file, p.images_to_view])).toEqual(expected.parts.map((p) => [p.file, p.images_to_view]));
  for (const p of expected.parts) {
    expect(normaliseTsManifest(fs.readFileSync(path.join(path.dirname(m.manifest_path), p.file), 'utf8'), path.dirname(m.manifest_path)), p.file).toBe(p.text);
  }
});
