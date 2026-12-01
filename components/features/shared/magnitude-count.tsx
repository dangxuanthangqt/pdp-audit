/**
 * A count with a neutral bar sized against the largest value in its column, for counts that are neither good nor bad
 * (rules-color.md M4: no status colour). The number stays the value; the bar only helps compare rows at a glance.
 */
export function MagnitudeCount({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (100 * value) / max) : 0;
  return (
    <span className="inline-flex items-center justify-end gap-2.5 whitespace-nowrap">
      <span aria-hidden="true" className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-foreground/25" style={{ width: `${pct}%` }} />
      </span>
      <span className="num min-w-[3ch] text-right font-medium">{value.toLocaleString('en-US')}</span>
    </span>
  );
}
