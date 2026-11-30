'use client';

import { useSyncExternalStore } from 'react';

const KEY = 'pdp-audit:collapse-pass';
const listeners = new Set<() => void>();
// Used when storage is blocked (private window, policy): the choice still applies for this visit.
let memory = true;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

function read(): boolean {
  try {
    const stored = window.localStorage.getItem(KEY);
    return stored === null ? memory : stored !== '0';
  } catch {
    return memory;
  }
}

/** "Collapse passing rows": on by default, remembered per browser. The server render uses the default; the browser then reads its own choice. */
export function useCollapsePreference() {
  const collapse = useSyncExternalStore(subscribe, read, () => true);
  function setCollapse(next: boolean) {
    memory = next;
    try {
      window.localStorage.setItem(KEY, next ? '1' : '0');
    } catch {
      // not persisted, still applied for this visit
    }
    listeners.forEach((l) => l());
  }
  return { collapse, setCollapse };
}
