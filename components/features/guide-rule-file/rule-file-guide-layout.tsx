import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

/** The reading rhythm of the page: a line stays about 72 characters and never leaves a lone last word. */
export const TEXT = 'max-w-[72ch] text-sm/6 text-pretty';

/** A titled sub-block of a section (h3 under the section's h2). */
export function Block({ title, children, id }: { title: ReactNode; children: ReactNode; id?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-2" id={id}>
      <h3 className="text-base font-semibold text-wrap text-heading">{title}</h3>
      {children}
    </div>
  );
}

/**
 * A notice that is part of the text, not an alert: nothing here is announced when the page opens (the app's Banner is a
 * live region for a state that just changed). The icon and the title carry the tone, never the colour alone.
 */
export function Callout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-status-manual/25 bg-status-manual-bg p-4 text-sm">
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-status-manual" />
      <div className="min-w-0">
        <p className="font-medium text-status-manual">{title}</p>
        <div className="mt-0.5 max-w-[72ch] text-pretty text-foreground/80">{children}</div>
      </div>
    </div>
  );
}
