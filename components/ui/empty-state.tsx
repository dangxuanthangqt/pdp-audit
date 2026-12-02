import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  /** Optional: only where the empty block IS the page (e.g. a load error). Widgets and tables stay text-only. */
  icon?: LucideIcon;
  /** Next step for the user (e.g. a Button): an empty screen should say what to do. */
  action?: ReactNode;
}

// evon:ui-ux empty state (components/empty-state.md): quiet, centred, in the place the data would be. No illustration, no big
// headline: the title is a 14px medium line, the description is muted text/6 (T30). The title is NOT a heading: it sits inside
// a section (Panel h2) or a table, and an h2 there read as one more section title at the same level (V6).
// No opacity on the muted text (it is at 4.95:1 already).
export function EmptyState({ title, description, icon: Icon, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-6 text-center">
      {Icon ? <Icon aria-hidden="true" className="mb-1 size-5 text-muted-foreground" /> : null}
      <p className="text-sm font-medium text-heading">{title}</p>
      {description ? <p className="max-w-prose text-sm/6 text-pretty text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
