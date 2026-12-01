import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import { ProgressBar } from '@/components/features/shared/progress-bar';
import { formatInteger } from '@/i18n/format-integer';
import { TABLE_NUM_TD, TABLE_ROW_TH, TABLE_TH } from './image-check-table-classes';
import { ScrollFadeRegion } from './scroll-fade-region';
import { FACTS_CLASS, Fact } from './step-panel';
import type { ImageCheckStatusState } from './use-image-check-status';

const n = formatInteger;

/** Image-check progress of the collection and each bubble: checked, still pending, and how many pending are sentiment sets. */
export function ProgressPanel({ status }: { status: ImageCheckStatusState }) {
  const t = useTranslations('imageCheck');
  const { data, loading, error, reload } = status;
  const s = data?.status;
  return (
    <Panel title={t('progress.title')} hint={s ? t('progress.hint', { checked: n(s.checked), n: s.products, shown: n(s.products) }) : undefined} id="image-progress">
      {error ? (
        <p role="alert" className="text-sm font-semibold text-status-fail">
          {t('progress.readFailed', { error })}{' '}
          <button type="button" onClick={reload} className="inline-flex min-h-6 cursor-pointer items-center underline">{t('retry')}</button>
        </p>
      ) : null}
      {!s && loading ? (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
          {t('progress.reading')}
        </p>
      ) : null}
      {s ? (
        <>
          <dl aria-label={t('progress.factsLabel')} className={FACTS_CLASS}>
            <Fact label={t('progress.checked')} value={s.checked} />
            <Fact label={t('progress.pending')} value={s.pending} />
            <Fact label={t('progress.pendingSentiment')} value={s.pending_sentiment} />
            <Fact label={t('progress.pendingOther')} value={s.pending_other} />
          </dl>
          <ScrollFadeRegion label={t('progress.tableRegion')}>
            <table className="w-full min-w-120 border-collapse text-sm">
              <caption className="sr-only">{t('progress.caption')}</caption>
              <thead>
                <tr>
                  <th scope="col" className={`${TABLE_TH} sticky left-0 z-[2] text-left`}>{t('progress.columns.collection')}</th>
                  <th scope="col" className={`${TABLE_TH} text-right`}>{t('progress.columns.products')}</th>
                  <th scope="col" className={`${TABLE_TH} text-right`}>{t('progress.columns.pending')}</th>
                  <th scope="col" className={`${TABLE_TH} text-left`}>{t('progress.columns.checked')}</th>
                </tr>
              </thead>
              <tbody>
                {s.collections.map((c) => (
                  <tr key={c.handle} className="border-b border-border align-top last:border-b-0">
                    <th scope="row" className={`${TABLE_ROW_TH} max-w-[min(18rem,45vw)] text-pretty`}>
                      {c.handle === s.collection ? t('progress.main') : (c.label ?? c.handle)}
                      <span className="num block text-xs font-normal wrap-anywhere text-muted-foreground">{c.handle}</span>
                    </th>
                    {c.scanned ? (
                      <>
                        <td className={TABLE_NUM_TD}>{n(c.products)}</td>
                        <td className={TABLE_NUM_TD}>{n(c.pending)}</td>
                        <td className="px-3 py-2"><ProgressBar done={c.products - c.pending} total={c.products} label={t('progress.checkedIn', { handle: c.handle })} /></td>
                      </>
                    ) : (
                      <td colSpan={3} className="px-3 py-2 text-pretty text-muted-foreground">{t('progress.notScanned')}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollFadeRegion>
        </>
      ) : null}
    </Panel>
  );
}
