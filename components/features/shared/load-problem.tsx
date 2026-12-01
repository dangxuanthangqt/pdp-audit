import { useTranslations } from 'next-intl';
import { notFound as nextNotFound } from 'next/navigation';
import { UNKNOWN_LOAD_ERROR, type Problem } from './load-result';

/**
 * Body of a page whose data did not load. `not_found` becomes the framework 404; a load error is shown in words
 * with the reason, never as an empty table that looks like "no data".
 * evon:ui-ux "Lỗi tải" (empty-state.md): no icon, what failed in error red, why in muted text, same padding as an empty
 * block. `--error-strong`, not `--error-text`: the block can sit on the mint page where error-text is 4.48:1 (W6).
 */
export function LoadProblem({ problem }: { problem: Problem }) {
  const t = useTranslations('errors');
  if (problem.state === 'not_found') nextNotFound();
  // The loader's message is data (the server's words), except the default-locale "unknown error" it words itself.
  const reason = problem.state === 'error' ? (problem.message === UNKNOWN_LOAD_ERROR ? t('client.unknown') : problem.message) : null;
  return (
    <div role="alert" className="flex flex-col items-center gap-1 px-6 py-6 text-center">
      <h2 className="text-sm font-medium text-status-fail">{t('load.title')}</h2>
      {reason !== null ? <p className="max-w-prose text-sm/6 text-pretty text-muted-foreground wrap-anywhere">{reason}</p> : null}
    </div>
  );
}
