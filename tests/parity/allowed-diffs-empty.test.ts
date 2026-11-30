// Guard: tests/parity/allowed-diffs.yaml must stay empty. An entry hides a real difference from the parity run, and the
// only valid reason is Python-side nondeterminism proven with PYTHONHASHSEED runs (see the file header). Adding one
// therefore means changing THIS test on purpose, in the same review, with the proof.
import fs from 'node:fs';
import { parse } from 'yaml';
import { expect, it } from 'vitest';
import { ALLOWED_DIFFS_FILE, readAllowedDiffs } from './compare-rows';

it('allowed-diffs.yaml has no entry', () => {
  expect(readAllowedDiffs()).toEqual([]);
  const raw = parse(fs.readFileSync(ALLOWED_DIFFS_FILE, 'utf8')) as { allowed?: unknown[] | null } | null;
  expect(raw?.allowed ?? []).toEqual([]);
});
