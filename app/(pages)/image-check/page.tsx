import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AccuracyTable } from '@/components/features/image-check/accuracy-table';
import { ImageCheckWorkflow } from '@/components/features/image-check/image-check-workflow';
import { loadImageCheck } from '@/components/features/image-check/load-image-check';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { PageHeader } from '@/components/shell/page-header';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('imageCheck');
  return { title: t('title') };
}

export default async function ImageCheckPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const requested = (await searchParams).collection;
  const loaded = await loadImageCheck(typeof requested === 'string' ? requested : undefined);
  const t = await getTranslations('imageCheck');
  const header = <PageHeader title={t('title')} description={t('description')} />;
  if (loaded.state !== 'ok') return <>{header}<LoadProblem problem={loaded} /></>;

  const { collections, initial, accuracy } = loaded.data;
  return (
    <>
      {header}
      {initial === null ? (
        <EmptyState
          title={t('empty.title')}
          description={t('empty.description')}
          action={<Link href="/sources" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>{t('empty.action')}</Link>}
        />
      ) : (
        <ImageCheckWorkflow collections={collections} initial={initial} />
      )}
      <AccuracyTable rows={accuracy} />
    </>
  );
}
