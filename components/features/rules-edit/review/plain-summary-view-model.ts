// The plain-language summary of a change (pure): what a person reads before the unit-by-unit difference. It is derived from
// that same difference, never recounted, so its numbers always add up to the units below it. Product profiles are counted
// per kind of change; each shared setting gets its own line, as there are only eight and each means something else.

import { isSharedUnitName, type SharedUnitName } from '@/lib/rules/standard/schemas-shared';
import type { UnitDiff } from './draft-api-types';
import { productTypeSlugOf } from './diff-view-model';

export type PlainSummaryLine =
  | { kind: 'profile'; change: UnitDiff['change']; n: number }
  | { kind: 'shared'; change: UnitDiff['change']; unit: SharedUnitName; leaves: number };

const CHANGES: readonly UnitDiff['change'][] = ['added', 'changed', 'removed'];
const SHARED = 'shared/';

export function summarizeChangePlain(diff: readonly UnitDiff[]): PlainSummaryLine[] {
  const profiles = CHANGES.flatMap((change): PlainSummaryLine[] => {
    const n = diff.filter((u) => u.change === change && productTypeSlugOf(u.unit) !== null).length;
    return n > 0 ? [{ kind: 'profile', change, n }] : [];
  });
  const shared = diff.flatMap((u): PlainSummaryLine[] => {
    const name = u.unit.startsWith(SHARED) ? u.unit.slice(SHARED.length) : '';
    return isSharedUnitName(name) ? [{ kind: 'shared', change: u.change, unit: name, leaves: u.leaves.length }] : [];
  });
  return [...profiles, ...shared];
}
