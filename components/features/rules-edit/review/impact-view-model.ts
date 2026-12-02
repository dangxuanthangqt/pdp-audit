// What the impact block shows and when Apply may open, as data (pure). The status changes keep the server's order
// (impact-summary.ts puts PASS→FAIL, FAIL→PASS, then →MANUAL / →NO_REFERENCE first); long lists are cut, with the count
// of what is hidden.

import type { ImpactSummary, ImpactTransition } from '@/lib/rules/edit/impact-summary';
import type { ImpactView } from './draft-api-types';

export const ROWS_SHOWN = 20;
export const EXAMPLES_SHOWN = 5;
/** Waiting this long for the answer (queued or running) is "longer than usual" (the real catalog takes about 25 s). */
export const SLOW_AFTER_MS = 90_000;

/** The codes a failed impact carries (lib/rules/edit/impact-state.ts and the draft errors); each has a sentence `rulesEdit.impact.code.<code>` (the key is relative to `rulesEdit.impact`). */
export const IMPACT_FAILED_CODES = ['DRAFT_BLOCKED', 'DRAFT_CORRUPT', 'RULES_UNREADABLE', 'COMPILED_SHAPE_INVALID', 'IMPACT_JOB_FAILED', 'IMPACT_NOT_COMPUTED'] as const;
/** The effect was never measured (no job ran, or its result cannot be read): not an error, just not known. */
export const NOT_MEASURED_CODE = 'IMPACT_NOT_COMPUTED';

export type ImpactFailedCode = (typeof IMPACT_FAILED_CODES)[number];
const isKnownFailedCode = (code: string): code is ImpactFailedCode => (IMPACT_FAILED_CODES as readonly string[]).includes(code);

export const impactFailedKey = (code: string) => (isKnownFailedCode(code) ? (`code.${code}` as const) : null);

/**
 * 'wait': the number is not there yet; 'stale': the rules moved on, so the number is no longer true (the poll already
 * counts a draft that is behind the rules as stale); null: Apply may open (a failed measure does not stop an informed apply).
 */
export function applyLockOf(impact: ImpactView | null): 'wait' | 'stale' | null {
  if (impact?.status === 'stale') return 'stale';
  return impact === null || impact.status === 'queued' || impact.status === 'running' ? 'wait' : null;
}

export interface SummaryView {
  none: boolean;
  changed: number;
  total: number;
  doneAffected: number;
  rows: readonly ImpactTransition[];
}

export const summaryView = (s: ImpactSummary): SummaryView => ({
  none: s.changedProducts === 0 && s.transitions.length === 0,
  changed: s.changedProducts,
  total: s.products,
  doneAffected: s.doneAffected,
  rows: s.transitions,
});

/** The rows to draw: the first ROWS_SHOWN, or all when `all`; `hidden` counts the rest. */
export function impactRows(view: SummaryView, all: boolean): { shown: readonly ImpactTransition[]; hidden: number } {
  const shown = all ? view.rows : view.rows.slice(0, ROWS_SHOWN);
  return { shown, hidden: view.rows.length - shown.length };
}
