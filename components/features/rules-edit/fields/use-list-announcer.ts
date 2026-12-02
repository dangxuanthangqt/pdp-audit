'use client';

import { useCallback, useState } from 'react';

/** The sentence a screen reader says after a row moved, was added or removed: one live region per list (`<p role="status" className="sr-only">`). */
export function useListAnnouncer(): [message: string, announce: (text: string) => void] {
  const [message, setMessage] = useState('');
  // The same sentence twice in a row (two moves to the same place) must still be said: it is cleared first.
  const announce = useCallback((text: string) => {
    setMessage('');
    queueMicrotask(() => setMessage(text));
  }, []);
  return [message, announce];
}
