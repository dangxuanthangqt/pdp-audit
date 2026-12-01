'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Sideways scroll box of an image-check table: a named, focusable region (keyboard users can scroll it). While more
 * columns sit to the right, the right edge fades over 2rem so a cut column reads as "more" (responsive.md, after R10);
 * at the end, or when everything fits, no fade.
 */
export function ScrollFadeRegion({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setFade(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    check();
    el.addEventListener('scroll', check, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(check);
    observer?.observe(el);
    if (el.firstElementChild) observer?.observe(el.firstElementChild);
    return () => {
      el.removeEventListener('scroll', check);
      observer?.disconnect();
    };
  }, []);
  return (
    <div
      ref={ref}
      role="region"
      aria-label={label}
      tabIndex={0}
      data-fade={fade || undefined}
      className="relative overflow-x-auto data-fade:[mask-image:linear-gradient(to_right,#000_calc(100%-2rem),transparent)]"
    >
      {children}
    </div>
  );
}

/** Header cell of the image-check tables, the same look as DataTable / DETAIL_TH: xs, medium, muted, on a hairline. */
export const TABLE_TH = 'border-b border-border bg-surface px-3 py-2 align-bottom text-xs font-medium whitespace-nowrap text-muted-foreground';
/** Row header (first column), pinned while the table scrolls sideways; bg-surface so the scrolled cells pass under it. */
export const TABLE_ROW_TH = 'sticky left-0 z-[1] bg-surface px-3 py-2 text-left font-medium text-foreground';
/** A number cell: right-aligned, tabular figures. */
export const TABLE_NUM_TD = 'num px-3 py-2 text-right whitespace-nowrap';
