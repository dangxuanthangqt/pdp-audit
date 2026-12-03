// The plain-language summary of a change (plan 261202-2229 phase 14): the same units as the detailed difference, grouped
// by what a person thinks in (product profiles, shared settings), never recounted from another source.
import { describe, expect, it } from 'vitest';
import { summarizeChangePlain } from '@/components/features/rules-edit/review/plain-summary-view-model';
import { summarizeDiff } from '@/components/features/rules-edit/review/diff-view-model';
import type { UnitDiff } from '@/components/features/rules-edit/review/draft-api-types';

const leaf = (path: string) => ({ path, old: 1, new: 2 });
const unit = (name: string, change: UnitDiff['change'], paths: string[] = ['x']): UnitDiff => ({
  unit: name,
  kind: name.startsWith('product-types/') ? 'product-type' : (name.slice('shared/'.length) as UnitDiff['kind']),
  change,
  leaves: paths.map(leaf),
});

describe('summarizeChangePlain', () => {
  it('nothing changes: no lines', () => {
    expect(summarizeChangePlain([])).toEqual([]);
  });

  it('counts product profiles per kind of change; a kind with zero is left out', () => {
    const lines = summarizeChangePlain([
      unit('product-types/a', 'added'), unit('product-types/b', 'added'), unit('product-types/c', 'changed'), unit('product-types/d', 'removed'),
    ]);
    expect(lines).toEqual([
      { kind: 'profile', change: 'added', n: 2 },
      { kind: 'profile', change: 'changed', n: 1 },
      { kind: 'profile', change: 'removed', n: 1 },
    ]);
  });

  it('names each shared setting with how many places change in it, in the diff order', () => {
    const lines = summarizeChangePlain([unit('shared/thresholds', 'changed', ['a', 'b', 'c']), unit('shared/seasons', 'changed', ['z'])]);
    expect(lines).toEqual([
      { kind: 'shared', change: 'changed', unit: 'thresholds', leaves: 3 },
      { kind: 'shared', change: 'changed', unit: 'seasons', leaves: 1 },
    ]);
  });

  it('profile lines add up to the units of the detailed difference', () => {
    const diff = [unit('product-types/a', 'added'), unit('product-types/b', 'changed'), unit('shared/naming', 'changed'), unit('shared/spelling', 'removed')];
    const lines = summarizeChangePlain(diff);
    const profiles = lines.filter((l) => l.kind === 'profile').reduce((n, l) => n + l.n, 0);
    const shared = lines.filter((l) => l.kind === 'shared').length;
    expect(profiles + shared).toBe(summarizeDiff(diff).total);
  });
});
