'use client';

import { useEffect, useState } from 'react';
import { fetchImageStatus, type ImageStatusAnswer } from './image-check-api';

export interface ImageCheckStatusState {
  data: ImageStatusAnswer | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

interface Answer {
  collection: string;
  version: number;
  data: ImageStatusAnswer | null;
  error: string | null;
}

/**
 * Progress + batch folder of one collection. The last answer stays on screen while a reload runs; an answer for a
 * collection the user already left is never shown, and a slow one is dropped.
 */
export function useImageCheckStatus(collection: string): ImageCheckStatusState {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    fetchImageStatus(collection).then(
      (data) => live && setAnswer({ collection, version, data, error: null }),
      (e: unknown) => live && setAnswer({ collection, version, data: null, error: e instanceof Error ? e.message : 'Không đọc được tiến độ' }),
    );
    return () => {
      live = false;
    };
  }, [collection, version]);

  const mine = answer?.collection === collection ? answer : null;
  return { data: mine?.data ?? null, loading: mine === null || mine.version !== version, error: mine?.error ?? null, reload: () => setVersion((v) => v + 1) };
}
