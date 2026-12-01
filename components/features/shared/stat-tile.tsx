import type { LucideIcon } from 'lucide-react';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';

interface StatTileProps {
  label: string;
  value: number;
  icon: LucideIcon;
  /** Token classes ("text-status-fail bg-status-fail-bg"); the icon and label carry the meaning, colour only reinforces it. */
  tone?: string;
}

// Mint sương stat card (DESIGN.md "ô icon pastel"): a white card with no border; the status tone lives only in the icon
// tile, so a row of tiles reads as one family and the number stays the heaviest thing. `min-w-0` lets a long number wrap
// inside the tile instead of widening the page.
export function StatTile({ label, value, icon: Icon, tone }: StatTileProps) {
  return (
    <div className="flex min-w-36 flex-1 flex-col gap-2 rounded-card bg-surface px-4 py-3 text-foreground shadow-card">
      <span className={cn('flex size-9 items-center justify-center rounded-xl', tone ?? 'bg-item-hover text-heading')}>
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <p className="num min-w-0 text-2xl font-semibold tabular-nums [overflow-wrap:anywhere]">{formatInteger(value)}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
