import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { GuideGlossary } from '@/components/features/guide/guide-glossary';
import { GuideScreenMap } from '@/components/features/guide/guide-screen-map';
import { GUIDE_PARTS } from '@/components/features/guide/guide-sections';
import { GUIDE_PAGE_COLUMNS, GuideTableOfContents } from '@/components/features/guide/guide-table-of-contents';
import { GuideTroubleshooting } from '@/components/features/guide/guide-troubleshooting';
import { GuideWorkflowSteps } from '@/components/features/guide/guide-workflow-steps';
import { PageHeader } from '@/components/shell/page-header';

// Static content: no loader, no database, no force-dynamic. Only the UI language (cookie) changes what is rendered.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('guide');
  return { title: t('title') };
}

/**
 * /guide: how to use the app day to day, the screens, what the labels mean and what to do when something goes wrong.
 * A reading page: the column stops at 56rem (text lines stay ~72ch and cards do not stretch half-empty across a wide
 * screen); from xl the table of contents moves to a sticky column beside it.
 */
export default async function GuidePage() {
  const t = await getTranslations('guide');
  const toc = GUIDE_PARTS.map((part) => ({ id: part, label: t(`toc.${part}`) }));
  return (
    <div className={GUIDE_PAGE_COLUMNS}>
      <div className="flex min-w-0 flex-col gap-4">
        <PageHeader title={t('title')} description={t('description')} />
        <GuideTableOfContents placement="top" items={toc} />
        <GuideWorkflowSteps />
        <GuideScreenMap />
        <GuideGlossary />
        <GuideTroubleshooting />
      </div>
      <GuideTableOfContents placement="rail" items={toc} />
    </div>
  );
}
