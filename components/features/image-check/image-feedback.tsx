'use client';

import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState, type ReactNode } from 'react';
import { fetchImageFeedback, type ImageFeedback as Feedback } from './image-check-api';
import { ImageFeedbackItem, type ImageCheckLine } from './image-feedback-item';
import { useImageCheckErrorText } from './use-image-check-error-text';

/** `failure` holds the caught error itself, translated at render (the UI language can change after the read). */
type Answer = { handle: string; version: number; feedback: Feedback | null; failure: { error: unknown } | null };

/**
 * Đúng/Sai for each AI check of a product. The verdicts of the product's current image check come from
 * GET /api/image-check/feedback; a product that was never image-checked (404) shows nothing here.
 */
export function ImageFeedback({ handle, checks }: { handle: string; checks: readonly ImageCheckLine[] }) {
  const t = useTranslations('imageCheck');
  const errorText = useImageCheckErrorText();
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [version, setVersion] = useState(0);
  const hasChecks = checks.length > 0;
  useEffect(() => {
    if (!hasChecks) return; // no stored result: nothing to judge, nothing to ask
    let live = true;
    fetchImageFeedback(handle).then(
      (feedback) => live && setAnswer({ handle, version, feedback, failure: null }),
      (error: unknown) => live && setAnswer({ handle, version, feedback: null, failure: { error } }),
    );
    return () => {
      live = false;
    };
  }, [handle, version, hasChecks]);

  const mine = answer?.handle === handle ? answer : null;
  const loading = mine === null || mine.version !== version;
  const feedback = mine?.feedback ?? null;
  const settledNone = mine !== null && !loading && mine.failure === null && feedback === null;
  if (!hasChecks || settledNone) return null;
  return (
    <div className="flex w-full flex-col gap-2 border-t border-border pt-3">
      <h3 className="font-heading text-sm font-semibold text-foreground">{t('feedback.heading')}</h3>
      {loading && !feedback ? (
        <p role="status" className="flex items-center gap-2 text-sm text-foreground-muted">
          <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
          {t('feedback.reading')}
        </p>
      ) : null}
      {mine?.failure && !loading ? (
        <p role="alert" className="text-sm font-semibold text-status-fail">
          {t('feedback.readFailed', { error: errorText(mine.failure.error, true) ?? '' })}{' '}
          <button type="button" onClick={() => setVersion((v) => v + 1)} className="inline-flex min-h-6 items-center underline">{t('retry')}</button>
        </p>
      ) : null}
      {feedback ? (
        <>
          <p className="max-w-prose text-xs text-foreground-muted">
            {feedback.prompt_version
              ? t.rich('feedback.introWithVersion', { version: feedback.prompt_version, code: (chunks: ReactNode) => <code>{chunks}</code> })
              : t('feedback.intro')}
          </p>
          <ul className="m-0 flex list-none flex-col p-0">
            {checks.map((c) => (
              <ImageFeedbackItem
                key={c.key} handle={handle} check={c} current={feedback.feedback[c.key]}
                onSaved={(saved) => setAnswer({ handle, version, feedback: saved, failure: null })}
              />
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
