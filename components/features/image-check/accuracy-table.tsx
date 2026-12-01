import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Panel } from '@/components/features/shared/panel';
import type { AccuracyRow } from '@/lib/image-check/feedback';
import { ACCURACY_THRESHOLDS, AccuracyMeter, CorrectIncorrectSplit } from './accuracy-cells';
import { TABLE_NUM_TD, TABLE_ROW_TH, TABLE_TH } from './image-check-table-classes';
import { ScrollFadeRegion } from './scroll-fade-region';

// Short labels of the six checks, in the order of lib/views/image-row.ts IMAGE_CHECK_LABELS (not imported: that module reads the database).
const CHECK_COLUMNS = [
  ['product_type_match', 'Product type'], ['subject_match', 'Subject'], ['cover_text_match', 'Cover text'],
  ['inside_text_match', 'Inside text'], ['feature_claims', 'Feature claims'], ['wrong_images', 'Wrong images'],
] as const;

const n = (value: number) => value.toLocaleString('en-US');

/** How often the reviewer agreed with Claude Code, per prompt version (every Đúng/Sai ever given counts for the version it judged). */
export function AccuracyTable({ rows }: { rows: readonly AccuracyRow[] }) {
  const t = useTranslations('imageCheck.accuracy');
  const en = (chunks: ReactNode) => <span lang="en">{chunks}</span>;
  return (
    <Panel title={t('title')} hint={t('hint')} id="image-accuracy">
      {rows.length === 0 ? (
        <p className="text-sm text-pretty text-muted-foreground">{t('empty')}</p>
      ) : (
        <ScrollFadeRegion label={t('tableRegion')}>
          <table className="w-full min-w-4xl border-collapse text-sm">
            <caption className="sr-only">{t('caption')}</caption>
            <thead>
              <tr>
                <th scope="col" className={`${TABLE_TH} sticky left-0 z-[2] text-left`}>{t('columns.version')}</th>
                <th scope="col" className={`${TABLE_TH} text-right`}>{t('columns.judged')}</th>
                <th scope="col" className={`${TABLE_TH} text-right`}>{t('columns.correct')}</th>
                <th scope="col" className={`${TABLE_TH} text-right`}>{t('columns.incorrect')}</th>
                <th scope="col" className={`${TABLE_TH} text-right`}>{t('columns.accuracy')}</th>
                {CHECK_COLUMNS.map(([key, label]) => <th key={key} scope="col" className={`${TABLE_TH} text-right`}>{t.rich('columns.byCheck', { check: label, en })}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.prompt_version ?? 'none'} className="border-b border-border align-top last:border-b-0">
                  <th scope="row" className={`${TABLE_ROW_TH} max-w-[min(14rem,40vw)] text-pretty`}>
                    {r.prompt_version ? <code>{r.prompt_version}</code> : t('noVersion')}
                  </th>
                  <td className={TABLE_NUM_TD}>{n(r.judged)}</td>
                  <td className={TABLE_NUM_TD}>{n(r.correct)}</td>
                  <td className={`${TABLE_NUM_TD} ${r.incorrect > 0 ? 'text-status-fail' : ''}`}>{n(r.incorrect)}</td>
                  <td className={TABLE_NUM_TD}><AccuracyMeter correct={r.correct} judged={r.judged} /></td>
                  {CHECK_COLUMNS.map(([key]) => {
                    const c = r.by_check[key];
                    return <td key={key} className={TABLE_NUM_TD}>{c ? <CorrectIncorrectSplit correct={c.correct} incorrect={c.incorrect} /> : '–'}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollFadeRegion>
      )}
      {rows.length ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {t('legend', { good: String(ACCURACY_THRESHOLDS.good), fair: String(ACCURACY_THRESHOLDS.fair) })}
        </p>
      ) : null}
    </Panel>
  );
}
