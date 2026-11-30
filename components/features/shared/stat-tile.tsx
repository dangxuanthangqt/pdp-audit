import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/ui/cn';

interface StatTileProps {
  label: string;
  value: number;
  icon: LucideIcon;
  /** Token classes ("text-status-fail bg-status-fail-bg"); the icon and label carry the meaning, colour only reinforces it. */
  tone?: string;
}

export function StatTile({ label, value, icon: Icon, tone }: StatTileProps) {
  return (
    <div className={cn('flex min-w-36 flex-1 flex-col gap-1 rounded-card border border-border px-4 py-3', tone ?? 'bg-card text-foreground')}>
      <Icon aria-hidden="true" className="size-5" />
      <p className="num text-2xl font-semibold">{value.toLocaleString('en-US')}</p>
      <p className="text-sm">{label}</p>
    </div>
  );
}
