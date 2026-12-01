'use client';

import type { FocusEvent, ReactNode } from 'react';

/** Brings a tab fully into view when it takes focus, past the faded right edge and with room for the focus ring (scroll-px-9 = 2rem fade + 4px ring). */
function revealFocusedTab(e: FocusEvent<HTMLElement>) {
  e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/**
 * Boxed tabs (small-controls.md): one row that scrolls sideways when it does not fit, the right edge fades so a cut
 * tab reads as "more". Chrome does not scroll a partly visible element on focus, so this nav does it.
 * p-1 keeps the focus outline inside the scroll frame; pr-8 lets the last tab clear the fade.
 */
export function GroupTabsScroller({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav
      aria-label={label}
      onFocus={revealFocusedTab}
      className="-m-1 scroll-px-9 overflow-x-auto [mask-image:linear-gradient(to_right,#000_calc(100%-2rem),transparent)]"
    >
      <div className="flex w-max gap-1 p-1 pr-8">{children}</div>
    </nav>
  );
}
