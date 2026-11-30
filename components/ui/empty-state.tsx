import { Inbox, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  /** Next step for the user (e.g. a Button): an empty screen should say what to do. */
  action?: ReactNode;
}

export function EmptyState({ title, description, icon: Icon = Inbox, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <Icon aria-hidden="true" className="size-8 text-foreground-muted" />
      <h2 className="font-heading text-base font-semibold text-foreground">{title}</h2>
      {description ? <p className="max-w-prose text-sm text-foreground-muted">{description}</p> : null}
      {action}
    </div>
  );
}
