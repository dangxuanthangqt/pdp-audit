import { Eye, XCircle } from 'lucide-react';
import { cn } from '@/lib/ui/cn';

// A count that asks for action is a fixed-width chip (rules-color.md M7): icon left, number right, so the digits of a
// column line up. Zero and plain counts keep the same right padding so they sit on the same edge.
const TONES = {
  fail: { icon: XCircle, className: 'text-status-fail bg-status-fail-bg' },
  manual: { icon: Eye, className: 'text-status-manual bg-status-manual-bg' },
} as const;

interface CountChipProps {
  /** Null or undefined: nothing to count yet (not scanned), the cell stays empty. */
  value: number | null | undefined;
  /** `plain` for a count that is not a problem by itself (e.g. images waiting): a number, no colour. */
  tone: keyof typeof TONES | 'plain';
  /** What is counted, for the hover title, e.g. "lỗi". */
  label: string;
}

/** A count in a table cell. Zero is muted so the rows that need work stand out; colour is never the only signal (icon). */
export function CountChip({ value, tone, label }: CountChipProps) {
  if (value == null) return null;
  const text = value.toLocaleString('en-US');
  if (value === 0 || tone === 'plain') {
    return <span className={cn('num inline-block pr-1.5 whitespace-nowrap', value === 0 && 'text-muted-foreground')}>{text}</span>;
  }
  const { icon: Icon, className } = TONES[tone];
  return (
    <span
      title={`${text} ${label}`}
      className={cn('num inline-flex min-w-14 items-center justify-between gap-1.5 rounded-md px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-foreground/5 ring-inset', className)}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {text}
    </span>
  );
}
