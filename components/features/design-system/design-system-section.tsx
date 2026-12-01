import type { ReactNode } from 'react';
import { cn } from '@/lib/ui/cn';

// Building blocks of the temporary /design-system review page (D9 step 5). Flat like the skill: no hero, no marketing copy.

interface SectionProps {
  id: string;
  title: string;
  /** One short line on what the block decides; optional. */
  note?: ReactNode;
  children: ReactNode;
}

/** A titled block of the page: h2 (text-lg, T8) above its examples. */
export function DesignSystemSection({ id, title, note, children }: SectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex flex-col gap-4">
      <div>
        <h2 id={`${id}-title`} className="text-lg font-semibold text-heading">
          {title}
        </h2>
        {note ? <p className="mt-2 max-w-prose text-sm/6 text-pretty text-muted-foreground">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** White card holding a group of examples, Mint sương: 20px radius, soft shadow, no border, no ring (mock .card). */
export function DemoCard({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-4 rounded-card bg-surface p-4 shadow-card sm:p-5', className)}>
      {title ? <h3 className="text-base font-semibold text-heading">{title}</h3> : null}
      {children}
    </div>
  );
}

interface StateExampleProps {
  /** State name shown above the example, same place in every block ("Thường", "Rê", "Khoá"…). */
  label: string;
  /**
   * Set for a forced state (painted hover, focus, open…): the example is wrapped in `inert` so Tab skips it and the
   * probe ignores it. Leave unset for "Thường": that one is the real, live component.
   */
  demoState?: string;
  children: ReactNode;
  className?: string;
}

export function StateExample({ label, demoState, children, className }: StateExampleProps) {
  return (
    <div className={cn('flex min-w-0 flex-col items-start gap-2', className)}>
      <p className="text-xs text-muted-foreground">{label}</p>
      {demoState ? (
        <div inert data-demo-state={demoState}>
          {children}
        </div>
      ) : (
        children
      )}
    </div>
  );
}
