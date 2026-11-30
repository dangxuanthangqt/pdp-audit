'use client';

import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchImageFeedback, type ImageFeedback as Feedback } from './image-check-api';
import { ImageFeedbackItem, type ImageCheckLine } from './image-feedback-item';

type Answer = { handle: string; version: number; feedback: Feedback | null; error: string | null };

/**
 * Đúng/Sai for each AI check of a product. The verdicts of the product's current image check come from
 * GET /api/image-check/feedback; a product that was never image-checked (404) shows nothing here.
 */
export function ImageFeedback({ handle, checks }: { handle: string; checks: readonly ImageCheckLine[] }) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [version, setVersion] = useState(0);
  const hasChecks = checks.length > 0;
  useEffect(() => {
    if (!hasChecks) return; // no stored result: nothing to judge, nothing to ask
    let live = true;
    fetchImageFeedback(handle).then(
      (feedback) => live && setAnswer({ handle, version, feedback, error: null }),
      (e: unknown) => live && setAnswer({ handle, version, feedback: null, error: e instanceof Error ? e.message : 'Lỗi không xác định' }),
    );
    return () => {
      live = false;
    };
  }, [handle, version, hasChecks]);

  const mine = answer?.handle === handle ? answer : null;
  const loading = mine === null || mine.version !== version;
  const feedback = mine?.feedback ?? null;
  const settledNone = mine !== null && !loading && mine.error === null && feedback === null;
  if (!hasChecks || settledNone) return null;
  return (
    <div className="flex w-full flex-col gap-2 border-t border-border pt-3">
      <h3 className="font-heading text-sm font-semibold text-foreground">Kết quả của Claude Code đúng hay sai?</h3>
      {loading && !feedback ? (
        <p role="status" className="flex items-center gap-2 text-sm text-foreground-muted">
          <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
          Đang đọc đánh giá…
        </p>
      ) : null}
      {mine?.error && !loading ? (
        <p role="alert" className="text-sm font-semibold text-status-fail">
          Không đọc được đánh giá: {mine.error}{' '}
          <button type="button" onClick={() => setVersion((v) => v + 1)} className="inline-flex min-h-6 items-center underline">Thử lại</button>
        </p>
      ) : null}
      {feedback ? (
        <>
          <p className="max-w-prose text-xs text-foreground-muted">
            Bấm Đúng hoặc Sai cho từng check để app tính độ chính xác theo phiên bản prompt
            {feedback.prompt_version ? <> (<code>{feedback.prompt_version}</code>)</> : null}. Đánh giá gắn với lần check hiện tại; check lại thì bắt đầu từ đầu.
          </p>
          <ul className="m-0 flex list-none flex-col p-0">
            {checks.map((c) => (
              <ImageFeedbackItem
                key={c.key} handle={handle} check={c} current={feedback.feedback[c.key]}
                onSaved={(saved) => setAnswer({ handle, version, feedback: saved, error: null })}
              />
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
