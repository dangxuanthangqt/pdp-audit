import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import { StatusBadge } from '@/components/status/status-badge';
import { formatInteger } from '@/i18n/format-integer';
import { FACTS_CLASS, Fact } from './step-panel';

const Outcome = z.object({
  imported: z.number().int(),
  counts: z.object({ PASS: z.number().int(), FAIL: z.number().int(), MANUAL: z.number().int() }),
  files: z.array(z.string()).catch([]),
  issues: z.array(z.object({ handle: z.string(), status: z.string(), summary: z.string().nullable().catch(null) })).catch([]),
});

const MAX_ISSUES = 20;

/**
 * What an import stored: the counts per verdict and the products that did not pass, each linking to its page. The
 * products are one list split by hairlines (list-row), the name medium weight like the other rebuilt pages.
 */
export function ImportOutcome({ result }: { result: unknown }) {
  const t = useTranslations('imageCheck.importOutcome');
  const tStatus = useTranslations('common.status');
  const r = Outcome.safeParse(result);
  if (!r.success) return null;
  const { imported, counts, files, issues } = r.data;
  return (
    <div className="flex flex-col gap-3">
      <dl aria-label={t('factsLabel')} className={FACTS_CLASS}>
        <Fact label={t('imported')} value={imported} />
        <Fact label={tStatus('PASS')} value={counts.PASS} />
        <Fact label={tStatus('FAIL')} value={counts.FAIL} />
        <Fact label={tStatus('MANUAL')} value={counts.MANUAL} />
      </dl>
      {files.length ? <p className="text-sm wrap-anywhere text-muted-foreground">{t('from', { files: files.join(', ') })}</p> : null}
      {issues.length ? (
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-foreground">{t('issues', { shown: formatInteger(issues.length) })}</h3>
          <ul className="flex flex-col text-sm">
            {issues.slice(0, MAX_ISSUES).map((i) => (
              <li key={i.handle} className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border py-2 last:border-b-0">
                <StatusBadge status={i.status} size="sm" />
                <Link href={`/products/${encodeURIComponent(i.handle)}`} className="-my-1 inline-block py-1 font-medium wrap-anywhere text-foreground hover:underline">{i.handle}</Link>
                {i.summary ? <span lang="en" className="wrap-anywhere text-foreground">{i.summary}</span> : null}
              </li>
            ))}
          </ul>
          {issues.length > MAX_ISSUES ? <p className="text-sm text-muted-foreground">{t('moreIssues', { n: issues.length - MAX_ISSUES, shown: formatInteger(issues.length - MAX_ISSUES) })}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
