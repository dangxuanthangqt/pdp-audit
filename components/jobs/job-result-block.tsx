import { jobResultView } from '@/lib/ui/job-result';

/**
 * A finished job's result: the message, then the report lines in a preformatted block (the check-access report keeps
 * its columns). `collapsed` puts the lines behind a "Chi tiết" disclosure (job history table). Renders nothing when the
 * result says nothing.
 */
export function JobResultBlock({ result, collapsed = false }: { result: unknown; collapsed?: boolean }) {
  const { message, lines } = jobResultView(result);
  if (!message && !lines.length) return null;
  const pre = lines.length ? (
    <pre lang="en" className="max-h-80 overflow-auto rounded-control bg-muted p-2 font-mono text-xs whitespace-pre text-foreground-body">{lines.join('\n')}</pre>
  ) : null;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {message ? <p lang="en" className="wrap-anywhere text-foreground-body">{message}</p> : null}
      {pre && collapsed ? (
        <details>
          <summary className="min-h-6 cursor-pointer text-xs font-semibold text-link">Chi tiết ({lines.length} dòng)</summary>
          {pre}
        </details>
      ) : pre}
    </div>
  );
}
