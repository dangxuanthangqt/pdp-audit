import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/ui/cn';

interface SortHeaderProps {
  canSort: boolean;
  sorted: false | 'asc' | 'desc';
  onToggle: ((event: unknown) => void) | undefined;
  children: ReactNode;
}

/**
 * Column header content: a real button (keyboard + screen reader) when sortable, plain text otherwise.
 * evon:ui-ux sortable-header.md: muted text, no hover fill; hover or the sorted column turns the text foreground (same
 * weight, so the row does not shift). Every sortable column shows an arrow, ⇅ until sorted.
 */
export function SortHeader({ canSort, sorted, onToggle, children }: SortHeaderProps) {
  if (!canSort) return <span className="inline-flex min-h-11 items-center">{children}</span>;
  const Icon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown;
  return (
    <button
      type="button"
      onClick={onToggle}
      className={cn('inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-md whitespace-nowrap transition-colors hover:text-foreground', sorted && 'text-foreground')}
    >
      {children}
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
    </button>
  );
}

export function ariaSort(sorted: false | 'asc' | 'desc'): 'ascending' | 'descending' | 'none' {
  return sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none';
}
