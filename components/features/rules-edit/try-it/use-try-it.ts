'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { TrySend } from './try-api-client';

/** `idle`: not asked yet; `stale`: the form changed since the answer (the answer is kept, marked as old). */
export type TryStatus = 'idle' | 'running' | 'done' | 'stale' | 'offline';

interface Settled<A> {
  key: string;
  state: 'running' | 'done' | 'offline';
  answer: A | null;
}

/**
 * "Try" on demand (not while typing: the three groups answer from files and tables, not from a check). `body` is what the
 * button sends; the answer is tied to the body it was asked for, so it turns `stale` the moment the form moves on. One ask at
 * a time: a new one aborts the one still running, and a late answer is dropped.
 */
export function useTryIt<A>(send: TrySend<A>, body: unknown) {
  const key = JSON.stringify(body);
  const [settled, setSettled] = useState<Settled<A> | null>(null);
  const latest = useRef({ send, body, key });
  const controller = useRef<AbortController | null>(null);
  const seq = useRef(0);
  useEffect(() => {
    latest.current = { send, body, key };
  });
  useEffect(() => () => controller.current?.abort(), []);

  const run = useCallback(async () => {
    const now = latest.current;
    controller.current?.abort();
    const mine = ++seq.current;
    const abort = (controller.current = new AbortController());
    setSettled((s) => ({ key: now.key, state: 'running', answer: s?.answer ?? null }));
    try {
      const answer = await now.send(now.body, abort.signal);
      if (mine === seq.current) setSettled({ key: now.key, state: 'done', answer });
    } catch {
      if (mine === seq.current && !abort.signal.aborted) setSettled((s) => ({ key: now.key, state: 'offline', answer: s?.answer ?? null }));
    }
  }, []);

  const status: TryStatus = settled === null ? 'idle' : settled.state === 'running' ? 'running' : settled.state === 'offline' ? 'offline' : settled.key === key ? 'done' : 'stale';
  return { status, answer: settled?.answer ?? null, run };
}
