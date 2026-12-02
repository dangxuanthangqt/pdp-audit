// What the impact block shows and when Apply may open, as data (the component only draws it): the server's order of the
// status changes is kept, long lists are cut with a count of what is hidden, and Apply is locked until the number a
// person decides on is there and still true.
import { describe, expect, it } from 'vitest';
import {
  applyLockOf, EXAMPLES_SHOWN, IMPACT_FAILED_CODES, impactFailedKey, impactRows, ROWS_SHOWN, summaryView,
} from '@/components/features/rules-edit/review/impact-view-model';
import type { ImpactSummary } from '@/lib/rules/edit/impact-summary';
import en from '@/messages/en/index.ts';
import vi from '@/messages/vi/index.ts';

const example = (n: number, done = false) => ({ handle: `p-${n}`, sku: `LP${n}`, title: `Product ${n}`, done });
const transition = (n: number, count = 3, examples = count) => ({
  item: `check-${n}`, from: 'PASS', to: 'FAIL', count, examples: Array.from({ length: examples }, (_, i) => example(i)),
});
const summary = (over: Partial<ImpactSummary> = {}): ImpactSummary => ({
  products: 120, changedProducts: 3, transitions: [transition(1)], byArea: { price: 3, name: 0, desc: 0 }, doneAffected: 1, ms: 40, ...over,
});

describe('applyLockOf', () => {
  it('waits while the answer is not there yet (no answer, queued, running)', () => {
    expect(applyLockOf(null)).toBe('wait');
    expect(applyLockOf({ status: 'queued' })).toBe('wait');
    expect(applyLockOf({ status: 'running' })).toBe('wait');
  });

  it('opens on done and on failed (a failed measure does not stop an informed apply)', () => {
    expect(applyLockOf({ status: 'done', summary: summary() })).toBeNull();
    expect(applyLockOf({ status: 'failed', code: 'IMPACT_JOB_FAILED' })).toBeNull();
    expect(applyLockOf({ status: 'failed', code: 'IMPACT_NOT_COMPUTED' })).toBeNull();
  });

  it('is locked as stale once the rules moved on (the number is no longer true)', () => {
    expect(applyLockOf({ status: 'stale' })).toBe('stale');
  });
});

describe('summaryView', () => {
  it('says whether anything changes and keeps the server order of the rows', () => {
    const view = summaryView(summary({ transitions: [transition(2), transition(1)] }));
    expect(view.none).toBe(false);
    expect(view.rows.map((r) => r.item)).toEqual(['check-2', 'check-1']);
    expect(summaryView(summary({ changedProducts: 0, transitions: [], doneAffected: 0 })).none).toBe(true);
  });

  it('cuts the rows at the limit and counts the rest', () => {
    const many = summary({ transitions: Array.from({ length: ROWS_SHOWN + 5 }, (_, i) => transition(i)) });
    const view = summaryView(many);
    expect(view.rows).toHaveLength(ROWS_SHOWN + 5);
    expect(impactRows(view, false)).toMatchObject({ shown: expect.any(Array), hidden: 5 });
    expect(impactRows(view, false).shown).toHaveLength(ROWS_SHOWN);
    expect(impactRows(view, true)).toMatchObject({ hidden: 0 });
    expect(impactRows(view, true).shown).toHaveLength(ROWS_SHOWN + 5);
  });

  it('shows the first examples of a row and counts the others the server sent', () => {
    const [row] = summaryView(summary({ transitions: [transition(1, 90, 20)] })).rows;
    expect(row!.examples.slice(0, EXAMPLES_SHOWN)).toHaveLength(EXAMPLES_SHOWN);
    expect(row!.examples).toHaveLength(20);
    expect(EXAMPLES_SHOWN).toBe(5);
  });
});

describe('impactFailedKey', () => {
  it('every code a failed impact carries (phase 03) has a sentence in vi and en', () => {
    expect([...IMPACT_FAILED_CODES].sort()).toEqual(
      ['COMPILED_SHAPE_INVALID', 'DRAFT_BLOCKED', 'DRAFT_CORRUPT', 'IMPACT_JOB_FAILED', 'IMPACT_NOT_COMPUTED', 'RULES_UNREADABLE'],
    );
    for (const catalog of [vi, en]) {
      const codes = (catalog.rulesEdit as { impact: { code: Record<string, string> } }).impact.code;
      for (const code of IMPACT_FAILED_CODES) expect(codes[code], code).toBeTypeOf('string');
      expect(Object.keys(codes).sort()).toEqual([...IMPACT_FAILED_CODES].sort());
    }
  });

  it('gives the key of a known code and null for any other (the generic sentence is used)', () => {
    expect(impactFailedKey('IMPACT_JOB_FAILED')).toBe('code.IMPACT_JOB_FAILED');
    expect(impactFailedKey('SOMETHING_NEW')).toBeNull();
  });
});
