'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { fetchImageStatus, type ImageStatusAnswer } from './image-check-api';
import { useImageCheckErrorText } from './use-image-check-error-text';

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
  /** The caught error itself, worded at render (the UI language can change after the read). */
  failure: { error: unknown } | null;
}

/**
 * Progress + batch folder of one collection. The last answer stays on screen while a reload runs; an answer for a
 * collection the user already left is never shown, and a slow one is dropped.
 */
export function useImageCheckStatus(collection: string): ImageCheckStatusState {
  const t = useTranslations('imageCheck.progress');
  const errorText = useImageCheckErrorText();
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    fetchImageStatus(collection).then(
      (data) => live && setAnswer({ collection, version, data, failure: null }),
      (error: unknown) => live && setAnswer({ collection, version, data: null, failure: { error } }),
    );
    return () => {
      live = false;
    };
  }, [collection, version]);

  const mine = answer?.collection === collection ? answer : null;
  const error = mine?.failure ? (errorText(mine.failure.error) ?? t('unreadable')) : null;
  return { data: mine?.data ?? null, loading: mine === null || mine.version !== version, error, reload: () => setVersion((v) => v + 1) };
}
