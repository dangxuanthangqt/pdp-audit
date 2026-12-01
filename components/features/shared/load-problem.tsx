import { notFound as nextNotFound } from 'next/navigation';
import type { Problem } from './load-result';

/**
 * Body of a page whose data did not load. `not_found` becomes the framework 404; a load error is shown in words
 * with the reason, never as an empty table that looks like "no data".
 * evon:ui-ux "Lỗi tải" (empty-state.md): no icon, what failed in error red, why in muted text, same padding as an empty
 * block. `--error-strong`, not `--error-text`: the block can sit on the mint page where error-text is 4.48:1 (W6).
 */
export function LoadProblem({ problem }: { problem: Problem }) {
  if (problem.state === 'not_found') nextNotFound();
  return (
    <div role="alert" className="flex flex-col items-center gap-1 px-6 py-6 text-center">
      <h2 className="text-sm font-medium text-status-fail">Không đọc được dữ liệu</h2>
      {problem.state === 'error' ? <p className="max-w-prose text-sm/6 text-pretty text-muted-foreground wrap-anywhere">{problem.message}</p> : null}
    </div>
  );
}
