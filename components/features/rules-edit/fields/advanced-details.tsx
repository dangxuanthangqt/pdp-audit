'use client';

import { ChevronRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useHasIssueUnder } from './field-context';

interface Props {
  title: ReactNode;
  /** Muted words after the title: what is inside. */
  hint?: ReactNode;
  /** Open at first because something inside is not at its default (read once, when the block first shows). */
  startOpen: boolean;
  /** Templates (`description`, `notes`) whose issues open the block and keep it open. */
  issuePrefixes: readonly string[];
  children: ReactNode;
}

/**
 * A folded block for the settings that are rarely touched. It starts open when a value inside is not the default, and stays
 * open while an issue (error or warning) is inside it, so nothing wrong is hidden. A link to a field inside (`?field=`) opens it
 * too (use-focus-field-from-url.ts); with no issue inside, the person closing it by hand is kept.
 */
export function AdvancedDetails({ title, hint, startOpen, issuePrefixes, children }: Props) {
  const [open, setOpen] = useState(startOpen);
  const hasIssue = useHasIssueUnder(issuePrefixes);
  // Derived, like the other folded parts of the form: while an issue (error or warning) sits inside, the block cannot be shut.
  return (
    <details open={open || hasIssue} onToggle={(e) => setOpen(e.currentTarget.open)} className="group flex flex-col gap-3">
      <summary onClick={(e) => (hasIssue ? e.preventDefault() : undefined)} className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-full py-1 pr-2 text-sm font-medium text-heading focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden="true" className="size-4 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
        {title}
        {hint ? <span className="font-normal text-muted-foreground">{hint}</span> : null}
      </summary>
      <div className="flex flex-col gap-5">{children}</div>
    </details>
  );
}
