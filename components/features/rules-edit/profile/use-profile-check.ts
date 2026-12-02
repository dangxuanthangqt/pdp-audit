'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '@/components/features/shared/api-client';
import type { CheckResult } from '../review/draft-api-types';
import { splitIssues, type RowIndex, type SplitIssues } from './issue-field-map';
import { checkRuleUnit, type CheckSend } from './profile-rules-api';

export type { CheckSend };
export type CheckStatus = 'idle' | 'running' | 'ok' | 'errors' | 'warnings' | 'offline' | 'conflict';

/** What an answer is read against: the value that was sent, the row ids of the form that sent it, the units that are this profile's. */
export interface Sent {
  /** The unit it was sent under. */
  unit: string | null;
  value: unknown;
  index: RowIndex;
  ownUnits: readonly string[];
}

interface Options {
  /** null: nothing to check (no code yet, or the code is taken): nothing is sent. */
  unit: string | null;
  value: unknown;
  baseVersion: number;
  index: RowIndex;
  known: ReadonlySet<string>;
  ownUnits: readonly string[];
  mode: 'edit' | 'new';
  send?: CheckSend;
  debounceMs?: number;
}

export interface ProfileCheck {
  status: CheckStatus;
  split: SplitIssues;
  /** The add page: the unit the server answered "changed" for, not "added": its code exists, adding would replace that profile (else null). */
  takenUnit: string | null;
  retry: () => void;
  /** Read the answer of a real call (Review the changes) like a check: its issues go to the fields. */
  adopt: (result: CheckResult, sent: Sent) => void;
  markConflict: () => void;
}

const NONE: SplitIssues = { byAddress: new Map(), orphan: [], other: [], errors: 0, warnings: 0 };
const isConflict = (e: unknown) => e instanceof ApiError && e.status === 409 && (e.body as { code?: unknown } | null)?.code === 'RULES_VERSION_CONFLICT';

/**
 * Checks the profile while it is typed (`POST /api/rules/drafts` with `check: true`: nothing is stored): once when the page
 * opens, then 400 ms after the last change. Each ask has a number and an abort signal; the answer of an older ask is dropped
 * and the last answer stays on screen until the next arrives (so nothing jumps). The server's issues are sorted into fields
 * on the value that was sent. A moved version stops the asking (the form must be reopened); a lost connection is a state.
 */
export function useProfileCheck({ unit, value, baseVersion, index, known, ownUnits, mode, send = checkRuleUnit, debounceMs = 400 }: Options): ProfileCheck {
  const [answer, setAnswer] = useState<{ result: CheckResult; sent: Sent } | null>(null);
  const [state, setState] = useState<'idle' | 'running' | 'done' | 'offline' | 'conflict'>(unit === null ? 'idle' : 'running');
  const latest = useRef({ unit, value, index, ownUnits, send });
  const seq = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const opened = useRef(false);
  const stopped = useRef(false);

  useEffect(() => {
    latest.current = { unit, value, index, ownUnits, send };
  });

  const ask = useCallback(async () => {
    const now = latest.current;
    if (now.unit === null || stopped.current) return;
    controller.current?.abort();
    const mine = ++seq.current;
    const abort = (controller.current = new AbortController());
    const sent: Sent = { unit: now.unit, value: now.value, index: now.index, ownUnits: now.ownUnits };
    setState('running');
    try {
      const result = await now.send({ unit: now.unit, value: now.value, baseVersion, check: true }, abort.signal);
      if (mine !== seq.current) return;
      setAnswer({ result, sent });
      setState('done');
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

  const split = useMemo(
    () => (answer ? splitIssues([...answer.result.blocking, ...answer.result.warnings], answer.sent.value, answer.sent.index, known, answer.sent.ownUnits) : NONE),
    [answer, known],
  );
  const adopt = useCallback((result: CheckResult, sent: Sent) => {
    seq.current++;
    controller.current?.abort();
    setAnswer({ result, sent });
    setState('done');
  }, []);
  const markConflict = useCallback(() => {
    stopped.current = true;
    controller.current?.abort();
    setState('conflict');
  }, []);
  const retry = useCallback(() => void ask(), [ask]);

  const sentUnit = answer?.sent.unit ?? null;
  const takenUnit = mode === 'new' && answer && sentUnit !== null && answer.result.diff.some((d) => d.unit === sentUnit && d.change !== 'added') ? sentUnit : null;
  const status: CheckStatus =
    unit === null ? 'idle'
    : state === 'idle' || state === 'running' || state === 'offline' || state === 'conflict' ? state
    : split.errors > 0 ? 'errors' : split.warnings > 0 ? 'warnings' : 'ok';
  return { status, split, takenUnit, retry, adopt, markConflict };
}
