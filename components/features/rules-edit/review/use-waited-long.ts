import { useEffect, useState } from 'react';

/**
 * True once `waiting` has lasted `ms` (counted from when it became true); stops counting when it ends. The panel that
 * waits for the impact uses it to say "taking longer than usual" without the page asking the server anything more.
 */
export function useWaitedLong(waiting: boolean, ms: number): boolean {
  const [long, setLong] = useState(false);
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setTimeout(() => setLong(true), ms);
    return () => clearTimeout(timer);
  }, [waiting, ms]);
  return waiting && long;
}
