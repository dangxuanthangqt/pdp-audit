import { useLocale } from 'next-intl';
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

/**
 * A titled block. Headings are h2 (the page header owns the single h1).
 * Mint sương card (DESIGN.md): white, no border, soft shadow, r20; title forest green.
 */
export function Panel({ title, hint, actions, children, className, id }: PanelProps) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    // An id makes the Panel a link target (#odoo-upload, #rate-limits, #settings-backup, the guide's parts): scroll-mt-20 keeps
    // its title clear of the 56px sticky top bar below lg (a small gap from lg, where nothing is sticky above it).
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn('flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card sm:p-5', id && 'scroll-mt-20', className)}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* `text-wrap` (greedy), not the global `balance`: balance pulled the title's last word down beside the hint ("A. Collection
            theo / mùa (Seasonal…)" at 375). Greedy fills the title line first; hint and English term move down whole. */}
        <h2 id={headingId} className="text-lg font-semibold text-wrap text-heading">
          {title}
          {/* inline-block: the hint moves to the next line as a whole instead of `text-wrap: balance` splitting the title to make room. */}
          {hint ? <span className="ml-2 inline-block text-sm font-normal text-pretty text-muted-foreground">{hint}</span> : null}
        </h2>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

/**
 * Old (English) name of a section, kept beside the Vietnamese title so the team recognises it. Marked as English.
 * Not shown in the English UI, where the title already is the English name.
 */
export function EnglishTerm({ children }: { children: string }) {
  if (useLocale() === 'en') return null;
  return (
    <span lang="en" className="ml-2 inline-block text-sm font-normal text-muted-foreground">
      ({children})
    </span>
  );
}
