import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import type { ReactNode } from 'react';

interface SortHeaderProps {
  canSort: boolean;
  sorted: false | 'asc' | 'desc';
  onToggle: ((event: unknown) => void) | undefined;
  children: ReactNode;
}

/** Column header content: a real button (keyboard + screen reader) when sortable, plain text otherwise. */
export function SortHeader({ canSort, sorted, onToggle, children }: SortHeaderProps) {
  if (!canSort) return <span className="inline-flex min-h-11 items-center">{children}</span>;
  const Icon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ChevronsUpDown;
  return (
    <button type="button" onClick={onToggle} className="inline-flex min-h-11 items-center gap-1.5 rounded-control font-semibold hover:text-primary">
      {children}
      <Icon aria-hidden="true" className={sorted ? 'size-4' : 'size-4 opacity-50'} />
    </button>
  );
}

export function ariaSort(sorted: false | 'asc' | 'desc'): 'ascending' | 'descending' | 'none' {
  return sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none';
}
