'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/** True while the element's content overflows it (either axis); re-measured when the element or its first child resizes. */
function useScrollable(ref: React.RefObject<HTMLElement | null>): boolean {
  const [scrollable, setScrollable] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setScrollable(el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
    check();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(check);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [ref]);
  return scrollable;
}

/**
 * A scroll box that is a Tab stop only while it actually scrolls (keyboard users can then scroll it; otherwise it is not an
 * empty stop). `role` + `label` name it for screen readers: "region" for the tables, "group" for a long value.
 */
export function ScrollableArea({ role, label, className, children }: { role: 'region' | 'group'; label: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const scrollable = useScrollable(ref);
  return (
    <div ref={ref} role={role} aria-label={label} tabIndex={scrollable ? 0 : undefined} className={className}>
      {children}
    </div>
  );
}
