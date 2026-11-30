import Link from 'next/link';
import { z } from 'zod';
import { StatusBadge } from '@/components/status/status-badge';
import { Fact } from './step-panel';

const Outcome = z.object({
  imported: z.number().int(),
  counts: z.object({ PASS: z.number().int(), FAIL: z.number().int(), MANUAL: z.number().int() }),
  files: z.array(z.string()).catch([]),
  issues: z.array(z.object({ handle: z.string(), status: z.string(), summary: z.string().nullable().catch(null) })).catch([]),
});

const MAX_ISSUES = 20;

/** What an import stored: the counts per verdict and the products that did not pass, each linking to its page. */
export function ImportOutcome({ result }: { result: unknown }) {
  const r = Outcome.safeParse(result);
  if (!r.success) return null;
  const { imported, counts, files, issues } = r.data;
  return (
    <div className="flex flex-col gap-3">
      <dl aria-label="Kết quả nhập" className="flex flex-wrap gap-2">
        <Fact label="Đã nhập" value={imported} />
        <Fact label="Đạt" value={counts.PASS} />
        <Fact label="Lỗi" value={counts.FAIL} />
        <Fact label="Kiểm thủ công" value={counts.MANUAL} />
      </dl>
      {files.length ? <p className="text-sm text-foreground-muted">Từ: {files.join(', ')}</p> : null}
      {issues.length ? (
        <div className="flex flex-col gap-1">
          <h3 className="font-heading text-sm font-semibold text-foreground">Sản phẩm không đạt ({issues.length})</h3>
          <ul className="flex flex-col gap-1 text-sm">
            {issues.slice(0, MAX_ISSUES).map((i) => (
              <li key={i.handle} className="flex flex-wrap items-baseline gap-2">
                <StatusBadge status={i.status} size="sm" />
                <Link href={`/products/${encodeURIComponent(i.handle)}`} className="underline">{i.handle}</Link>
                {i.summary ? <span lang="en" className="wrap-anywhere text-foreground-body">{i.summary}</span> : null}
              </li>
            ))}
          </ul>
          {issues.length > MAX_ISSUES ? <p className="text-sm text-foreground-muted">… và {issues.length - MAX_ISSUES} sản phẩm khác (xem trong collection).</p> : null}
        </div>
      ) : null}
    </div>
  );
}
