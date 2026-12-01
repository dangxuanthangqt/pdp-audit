import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { LINK_CHIP_NAME } from '@/components/ui/link-chip-classes';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { formatTimestamp } from '@/components/features/shared/format';
import { Panel } from '@/components/features/shared/panel';
import { ReviewBadge } from '@/components/status/review-badge';
import { EmptyState } from '@/components/ui/empty-state';
import { ITEM_LABEL, type CheckItem } from '@/lib/domain/check-items';
import type { ReviewStatus } from '@/lib/checks/model';
import { formatInteger } from '@/i18n/format-integer';
import type { RuleWrongItem } from './load-reports';

const TH = `${TABLE_TH} text-left`;
const TD = 'px-3 py-2';

/** Rows the reviewer flagged "Quy tắc sai": the rule itself looks wrong, so Vi can decide on the rule instead of the product. */
export function RuleWrongList({ items }: { items: readonly RuleWrongItem[] }) {
  const t = useTranslations('reports.ruleWrong');
  return (
    <Panel title={t('title')} hint={t('hint', { n: items.length, shown: formatInteger(items.length) })} id="rule-wrong">
      {items.length ? (
        <ScrollFadeRegion label={t('region')}>
          <table className="w-full min-w-[40rem] border-collapse text-sm">
            <caption className="sr-only">{t('caption')}</caption>
            <thead>
              <tr>
                <th scope="col" className={TH}>{t('columns.product')}</th>
                <th scope="col" className={TH}>{t('columns.check')}</th>
                <th scope="col" className={TH}>{t('columns.review')}</th>
                <th scope="col" className={TH}>{t('columns.note')}</th>
                <th scope="col" className={TH}>{t('columns.updated')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={`${r.key}|${r.item}`} className="border-b border-border align-top last:border-b-0">
                  <td className={TD}>
                    {r.handle ? (
                      <Link href={`/products/${encodeURIComponent(r.handle)}`} title={r.title ?? r.handle} className={LINK_CHIP_NAME}>{r.title ?? r.handle}</Link>
                    ) : (
                      <span className="font-medium text-foreground">{r.title ?? ''}</span>
                    )}
                    <span className="num block font-mono text-xs text-muted-foreground">{r.key}</span>
                  </td>
                  <td lang="en" className={TD}>{ITEM_LABEL[r.item as CheckItem] ?? r.item}</td>
                  <td className={TD}><ReviewBadge status={(r.reviewStatus as ReviewStatus | null) ?? ''} /></td>
                  <td className={`${TD} wrap-anywhere`}>{r.note || '–'}</td>
                  <td className={`num ${TD} text-xs whitespace-nowrap`}>{formatTimestamp(r.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollFadeRegion>
      ) : (
        <EmptyState title={t('emptyTitle')} description={t('emptyDescription')} />
      )}
    </Panel>
  );
}
