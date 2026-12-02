'use client';

import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@/components/features/shared/api-client';
import { apiErrorCode, getDraftState } from './draft-api-client';
import type { DraftState, ImpactView } from './draft-api-types';

export interface ImpactPoll {
  /** null until the first answer. */
  impact: ImpactView | null;
  /** The last ask did not get through (the next one is already planned). */
  retrying: boolean;
}

interface Options {
  pollMs?: number;
  fetchDraft?: (id: number, signal: AbortSignal) => Promise<DraftState>;
}

const isFinal = (impact: ImpactView): boolean => impact.status === 'done' || impact.status === 'stale' || impact.status === 'failed';

/**
 * Asks how the impact of a draft stands every 2 s and stops by itself at done / stale / failed, on unmount and when the
 * draft is gone (a failed impact with its code, so Apply says why). A lost connection keeps asking and says so. A draft
 * that is behind the rules counts as stale whatever its impact says (the number would no longer be true).
 */
export function useImpactPoll(draftId: number, { pollMs = 2000, fetchDraft = getDraftState }: Options = {}): ImpactPoll {
  const [poll, setPoll] = useState<ImpactPoll>({ impact: null, retrying: false });
  const fetchRef = useRef(fetchDraft);
  useEffect(() => {
    fetchRef.current = fetchDraft;
  });

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function tick() {
      try {
        const state = await fetchRef.current(draftId, controller.signal);
        if (controller.signal.aborted) return;
        const impact: ImpactView = state.now?.stale ? { status: 'stale' } : state.impact;
        setPoll({ impact, retrying: false });
        if (isFinal(impact)) return;
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 404) {
          setPoll({ impact: { status: 'failed', code: apiErrorCode(error) ?? 'DRAFT_NOT_FOUND' }, retrying: false });
          return;
        }
        setPoll((p) => ({ ...p, retrying: true }));
      }
      timer = setTimeout(() => void tick(), pollMs);
    }

    void tick();
    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [draftId, pollMs]);

  return poll;
}
