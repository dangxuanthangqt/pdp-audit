// Python `round(x, n)` and `format(x, ".2f")` / `f"{x:,.0f}"`. Both round the EXACT binary value half-to-even
// (`round(0.125, 2) == 0.12`, `f"{2.5:.0f}" == "2"`), while JS `toFixed` rounds exact ties away from zero
// (`(0.125).toFixed(2) === "0.13"`). Exact arithmetic on the IEEE-754 bits with BigInt.

function exactParts(x: number): { mant: bigint; exp2: number } {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, Math.abs(x));
  const hi = view.getUint32(0);
  const lo = view.getUint32(4);
  const biased = (hi >>> 20) & 0x7ff;
  const frac = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
  return biased === 0 ? { mant: frac, exp2: -1074 } : { mant: frac | (1n << 52n), exp2: biased - 1075 };
}

/** |x| * 10^n rounded half-to-even to an integer, computed exactly. */
function scaledRound(x: number, n: number): bigint {
  const { mant, exp2 } = exactParts(x);
  const num = mant * 10n ** BigInt(n);
  if (exp2 >= 0) return num << BigInt(exp2);
  const den = 1n << BigInt(-exp2);
  let q = num / den;
  const twice = (num % den) * 2n;
  if (twice > den || (twice === den && q % 2n === 1n)) q += 1n;
  return q;
}

/** `round(x, n)` for a Python float and n >= 0. */
export function pyRound(x: number, n: number): number {
  if (!Number.isFinite(x) || x === 0) return x;
  const q = scaledRound(x, n);
  const r = Number(`${q}e-${n}`);
  return x < 0 ? -r : r;
}

const group3 = (digits: string): string => digits.replace(/\B(?=(\d{3})+$)/g, ',');

/**
 * `format(x, f".{digits}f")`, with `thousands: true` for the `,` option (`f"{x:,.2f}"`). Negative values,
 * including -0.0 and values that round to zero, keep their "-" like Python.
 */
export function pyFormatFixed(x: number, digits: number, opts: { thousands?: boolean } = {}): string {
  if (Number.isNaN(x)) return 'nan';
  if (!Number.isFinite(x)) return x > 0 ? 'inf' : '-inf';
  const sign = x < 0 || Object.is(x, -0) ? '-' : '';
  const s = scaledRound(x, digits).toString().padStart(digits + 1, '0');
  let int = digits === 0 ? s : s.slice(0, -digits);
  if (opts.thousands) int = group3(int);
  return digits === 0 ? `${sign}${int}` : `${sign}${int}.${s.slice(-digits)}`;
}
