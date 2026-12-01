'use client';

import { useEffect, useRef, useState } from 'react';

const DURATION_MS = 900;
const format = (n: number): string => n.toLocaleString('en-US');

/** True only when the browser says motion is welcome (jsdom and old browsers have no matchMedia: no animation). */
function motionAllowed(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
}

/**
 * Is the number still hidden by CSS? `.dash-count` starts transparent (motion allowed only) and reveals itself after ~2.5 s
 * if no script takes over, so a slow hydration shows the final value instead of flashing it and dropping back to 0.
 */
function stillHidden(el: HTMLElement): boolean {
  return getComputedStyle(el).opacity === '0';
}

/**
 * Dashboard direction B: the number counts up to `value` in ~900 ms (ease-out cubic). The server renders the final value,
 * so without JS, with reduced motion, or when the page hydrates after the CSS has already revealed the number, the final
 * number is shown and nothing moves. The visible digits are `aria-hidden` (a screen reader must not read every step); callers put
 * the final value in visually hidden text next to the label, outside the number's <p> (E2E reads that <p>'s text).
 */
export function CountUpNumber({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || value <= 0 || !motionAllowed() || !stillHidden(el)) {
      setShown(value);
      setReady(true);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / DURATION_MS);
      setShown(Math.round(value * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    setShown(0);
    setReady(true);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <span ref={ref} aria-hidden="true" className="dash-count" data-ready={ready || undefined}>
      {format(shown)}
    </span>
  );
}
