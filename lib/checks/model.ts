// Check result model shared by all audit areas (Python `audit/checks/model.py`).
// Field names stay snake_case: results are stored in `check_results` and compared field by field with the Python
// golden results (parity), and the ported tests read them as Python does (`r.check_item`, `r.rule_text`).

import { pyFloatParse, PyFloat } from '@/lib/py-compat/py-float';
import { pyFormatFixed, pyRound } from '@/lib/py-compat/py-number-format';

export const PASS = 'PASS';
export const FAIL = 'FAIL';
export const MANUAL = 'MANUAL';
export const NO_REFERENCE = 'NO_REFERENCE';
export const SKIPPED = 'SKIPPED';
export const PENDING = 'PENDING';

export const STATUSES = [FAIL, MANUAL, NO_REFERENCE, PENDING, PASS, SKIPPED] as const;
export type CheckStatus = (typeof STATUSES)[number];
export const isCheckStatus = (v: unknown): v is CheckStatus => (STATUSES as readonly unknown[]).includes(v);

/** Review values as stored by the Python tool (`reviews.review_status`); empty string = not reviewed. */
export const REVIEW_STATUSES = ['OK', 'NEEDS_FIX', 'FIXED'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

/** Worst first: used for a product's overall (border) status. */
export const SEVERITY: readonly CheckStatus[] = [FAIL, MANUAL, NO_REFERENCE, PENDING, PASS, SKIPPED];

/** Python `@dataclass CheckResult`. Mutable on purpose: the price checker downgrades status/reason in place. */
export interface CheckResult {
  check_item: string;
  status: CheckStatus;
  reason: string;
  site_value: string;
  rule_text: string;
  basis: string[];
  detail: Record<string, unknown>;
}

/** `CheckResult(check_item, status, reason="", site_value="", rule_text="", basis=[], detail={})`. */
export function checkResult(
  check_item: string,
  status: CheckStatus,
  reason = '',
  extra: Partial<Pick<CheckResult, 'site_value' | 'rule_text' | 'basis' | 'detail'>> = {},
): CheckResult {
  return {
    check_item,
    status,
    reason,
    site_value: extra.site_value ?? '',
    rule_text: extra.rule_text ?? '',
    basis: extra.basis ?? [],
    detail: extra.detail ?? {},
  };
}

/** A value Python would pass to `float()`: number, numeric str, or a PyFloat. */
export type PriceLike = number | string | PyFloat;

function toFloat(v: PriceLike): number {
  if (v instanceof PyFloat) return v.value;
  if (typeof v === 'string') return pyFloatParse(v);
  return v;
}

/** `money(v)`: "$19", "$19.50", "$1,234", "–" for None. Half-even on the exact value, like Python's format. */
export function money(v: PriceLike | null | undefined): string {
  if (v === null || v === undefined) return '–';
  const f = toFloat(v);
  return `$${pyFormatFixed(f, Number.isInteger(f) ? 0 : 2, { thousands: true })}`;
}

/** `same_price(a, b)`: both present and equal once rounded to cents (Python `round(float(x), 2)`). */
export function samePrice(a: PriceLike | null | undefined, b: PriceLike | null | undefined): boolean {
  if (a === null || a === undefined || b === null || b === undefined) return false;
  return pyRound(toFloat(a), 2) === pyRound(toFloat(b), 2);
}
