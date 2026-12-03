import { useTranslations } from 'next-intl';
import { CatalogDataTable } from '@/components/features/catalog-data/catalog-data-table';
import { JobLauncher } from '@/components/features/shared/job-launcher';
import { formatTimestamp } from '@/components/features/shared/format';
import { Banner } from '@/components/shell/banner';
import { EmptyState } from '@/components/ui/empty-state';
import { formatInteger } from '@/i18n/format-integer';
import type { CollectionMembers } from './load-collection-members';

/**
 * What a collection that was never scanned shows: its product list when that was read (a banner says the products are not
 * checked yet), else one button that reads the list. Reading it makes no lovepop.com request and opens no product page.
 */
export function CollectionMembers({ handle, members }: { handle: string; members: CollectionMembers }) {
  const t = useTranslations('collectionDetail.members');
  if (!members.rows.length) {
    return (
      <div className="rounded-card bg-surface shadow-card">
        <EmptyState
          title={t('none.title')}
          description={t('none.description')}
          action={<JobLauncher type="members" payload={{ handle }} label={t('read')} icon="refresh" variant="secondary" />}
        />
      </div>
    );
  }
  return (
    <>
      <Banner variant="info" title={t('banner.title')}>
        {t('banner.body', { n: members.rows.length, shown: formatInteger(members.rows.length), at: formatTimestamp(members.read_at) || '–' })}
      </Banner>
      {/* The table sits under the summary and the banner, lower than on the catalog page, hence the smaller subtraction of height. */}
      <CatalogDataTable rows={members.rows} className="max-h-[max(26rem,calc(100dvh-30rem))]" />
    </>
  );
}
