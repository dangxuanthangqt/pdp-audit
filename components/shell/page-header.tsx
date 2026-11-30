import type { ReactNode } from 'react';

interface PageHeaderProps {
  /** The page's single h1. */
  title: string;
  description?: string;
  /** Primary actions for the page (keep to one primary Button). */
  actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-heading text-2xl font-bold">{title}</h1>
        {description ? <p className="mt-1 max-w-prose text-foreground-body">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
