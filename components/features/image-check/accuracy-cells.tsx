import { percent } from '@/components/features/shared/format';
import { cn } from '@/lib/ui/cn';

/** Provisional thresholds (not yet signed off): at or above GOOD is green, at or above FAIR amber, below it red. */
export const ACCURACY_THRESHOLDS = { good: 95, fair: 80 } as const;

const TONES = {
  good: { text: 'text-status-pass', bar: 'bg-status-pass' },
  fair: { text: 'text-status-manual', bar: 'bg-status-manual' },
  poor: { text: 'text-status-fail', bar: 'bg-status-fail' },
} as const;

export type AccuracyTone = keyof typeof TONES;

export function accuracyTone(pct: number): AccuracyTone {
  if (pct >= ACCURACY_THRESHOLDS.good) return 'good';
  if (pct >= ACCURACY_THRESHOLDS.fair) return 'fair';
  return 'poor';
}

const n = (value: number) => value.toLocaleString('en-US');

/** Accuracy as a short meter plus the number. The number carries the value; the colour only grades it against the thresholds. */
export function AccuracyMeter({ correct, judged }: { correct: number; judged: number }) {
  const pct = percent(correct, judged);
  const tone = TONES[accuracyTone(pct)];
  return (
    <span className="inline-flex items-center justify-end gap-2.5 whitespace-nowrap" data-tone={accuracyTone(pct)}>
      <span aria-hidden="true" className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
        <span className={cn('block h-full rounded-full', tone.bar)} style={{ width: `${pct}%` }} />
      </span>
      <span className={cn('num min-w-[3.5ch] text-right font-semibold', tone.text)}>{pct}%</span>
    </span>
  );
}

/** "correct/incorrect" for one check: a two-part bar (green share, red share) beside the numbers, which stay the source. */
export function CorrectIncorrectSplit({ correct, incorrect }: { correct: number; incorrect: number }) {
  return (
    <span className="inline-flex items-center justify-end gap-2 whitespace-nowrap">
      <span aria-hidden="true" className="flex h-1.5 w-12 gap-px overflow-hidden rounded-full bg-muted">
        {correct ? <span className="block h-full bg-status-pass" style={{ flexGrow: correct }} /> : null}
        {incorrect ? <span className="block h-full bg-status-fail" style={{ flexGrow: incorrect }} /> : null}
      </span>
      <span className="num">
        {n(correct)}
        <span className="text-muted-foreground">/</span>
        <span className={cn(incorrect > 0 && 'text-status-fail')}>{n(incorrect)}</span>
      </span>
    </span>
  );
}
