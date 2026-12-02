'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/components/features/shared/api-client';
import { apiErrorCode } from '../review/draft-api-client';
import { postPreview, type PreviewRowsAnswer, type PreviewSend } from './preview-api-client';

export type PreviewStatus = 'idle' | 'running' | 'done' | 'issues' | 'offline' | 'conflict';

interface Options {
  /** null: nothing to try (no configuration yet, or its code is taken): nothing is sent. */
  unit: string | null;
  value: unknown;
  baseVersion: number;
  send?: PreviewSend;
  debounceMs?: number;
}

export interface LivePreview {
  status: PreviewStatus;
  /** The last rows answer; kept while the next one runs (the table does not jump), dropped when the value has errors. */
  answer: PreviewRowsAnswer | null;
  retry: () => void;
}

/** Pause after the last keystroke before asking (phase 03: 600 ms). */
export const PREVIEW_DEBOUNCE_MS = 600;

const isConflict = (e: unknown) => e instanceof ApiError && e.status === 409 && apiErrorCode(e) === 'RULES_VERSION_CONFLICT';

/**
 * Tries the profile on real products while it is typed (POST /api/rules/preview, nothing stored): once when the page
 * opens, then 600 ms after the last change. One ask at a time per tab: a new ask aborts the one still running, and the
 * answer of an older ask is dropped. A moved rules version stops the asking (the page must be reloaded); a lost
 * connection is a state with a retry.
 */
export function useLiveSamplePreview({ unit, value, baseVersion, send = postPreview, debounceMs = PREVIEW_DEBOUNCE_MS }: Options): LivePreview {
  const [answer, setAnswer] = useState<PreviewRowsAnswer | null>(null);
  const [state, setState] = useState<Exclude<PreviewStatus, 'idle'>>('running');
  const latest = useRef({ unit, value, send });
  const seq = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const opened = useRef(false);
  const stopped = useRef(false);

  useEffect(() => {
    latest.current = { unit, value, send };
  });

  const ask = useCallback(async () => {
    const now = latest.current;
    if (now.unit === null || stopped.current) return;
    controller.current?.abort();
    const mine = ++seq.current;
    const abort = (controller.current = new AbortController());
    setState('running');
    try {
      const out = await now.send({ unit: now.unit, value: now.value, baseVersion }, abort.signal);
      if (mine !== seq.current) return;
      setAnswer('rows' in out ? out : null);
      setState('rows' in out ? 'done' : 'issues');
    } catch (error) {
      if (mine !== seq.current || abort.signal.aborted) return;
      if (isConflict(error)) stopped.current = true;
      setState(isConflict(error) ? 'conflict' : 'offline');
    }
  }, [baseVersion]);

  const key = JSON.stringify([unit, value]);
  useEffect(() => {
    if (unit === null) {
      controller.current?.abort();
      seq.current++;
      return;
    }
    const first = !opened.current;
    opened.current = true;
    const timer = setTimeout(() => void ask(), first ? 0 : debounceMs);
    return () => clearTimeout(timer);
    // `key` stands for unit + value (a new object each render must not restart the wait).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ask, debounceMs]);

  useEffect(() => () => controller.current?.abort(), []);

  const retry = useCallback(() => void ask(), [ask]);
  return { status: unit === null ? 'idle' : state, answer: unit === null ? null : answer, retry };
}
