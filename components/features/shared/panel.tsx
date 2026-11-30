import type { ReactNode } from 'react';
import { cn } from '@/lib/ui/cn';

interface PanelProps {
  title: ReactNode;
  /** Small text next to the title (counts, scope). */
  hint?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}

/** A titled block. Headings are h2 (the page header owns the single h1). */
export function Panel({ title, hint, actions, children, className, id }: PanelProps) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section id={id} aria-labelledby={headingId} className={cn('flex flex-col gap-3 rounded-card border border-border bg-card p-4', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id={headingId} className="font-heading text-lg font-semibold text-foreground">
          {title}
          {hint ? <span className="ml-2 text-sm font-normal text-foreground-muted">{hint}</span> : null}
        </h2>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

/** Old (English) name of a section, kept beside the Vietnamese title so the team recognises it. Marked as English. */
export function EnglishTerm({ children }: { children: string }) {
  return (
    <span lang="en" className="ml-2 text-sm font-normal text-foreground-muted">
      ({children})
    </span>
  );
}
