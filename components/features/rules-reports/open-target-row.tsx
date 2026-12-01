'use client';

import { useEffect } from 'react';

/**
 * Opens the product type a link points at (`/rules#<slug>`, from the catalog or the history) and moves focus to its
 * toggle. The <details> stays the one source of the row's state, so screen readers hear "expanded" and a click still
 * collapses it (CSS :target alone kept the row shown while <details> said closed). Rendered once per table.
 */
export function OpenTargetRow() {
  useEffect(() => {
    const open = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const details = id ? document.getElementById(id)?.querySelector('details') : null;
      if (!details) return;
      details.open = true;
      details.querySelector('summary')?.focus({ preventScroll: true });
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);
  return null;
}
