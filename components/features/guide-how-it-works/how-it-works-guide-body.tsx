import { getTranslations } from 'next-intl/server';
import { GUIDE_PAGE_COLUMNS, GuideTableOfContents } from '@/components/features/guide/guide-table-of-contents';
import { PageHeader } from '@/components/shell/page-header';
import { HowItWorksDescriptionSection } from './how-it-works-description-section';
import { HowItWorksGateSection } from './how-it-works-gate-section';
import { HowItWorksNameSection } from './how-it-works-name-section';
import { HowItWorksPriceSection } from './how-it-works-price-section';
import { HowItWorksReviewSection } from './how-it-works-review-section';
import { HowItWorksRunSection } from './how-it-works-run-section';
import { HowItWorksSourcesSection } from './how-it-works-sources-section';
import { HowItWorksStatusesSection } from './how-it-works-statuses-section';

/** The eight parts, in reading order: the id is the anchor and the key of the title under `guideHowItWorks.parts`. */
export const HOW_IT_WORKS_GUIDE_PARTS = ['sources', 'run', 'gate', 'price', 'name', 'description', 'statuses', 'review'] as const;

/**
 * /guide/how-it-works: how the app compares a product and grades it, for the people who read the results. A reading page
 * like /guide/rule-file (same column, same contents rail). Fixed text, no database; the business rules it summarises are
 * specified in docs/spec, which stays the reference when the two disagree.
 */
export async function HowItWorksGuideBody() {
  const t = await getTranslations('guideHowItWorks');
  const sections = await getTranslations('shell.sections');
  const toc = HOW_IT_WORKS_GUIDE_PARTS.map((part) => ({ id: part, label: t(`parts.${part}`) }));
  const crumbs = [{ label: sections('dashboard'), href: '/' }, { label: sections('guide'), href: '/guide' }, { label: t('title') }];
  return (
    <div className={GUIDE_PAGE_COLUMNS}>
      <div className="flex min-w-0 flex-col gap-4">
        <PageHeader title={t('title')} description={t('description')} crumbs={crumbs} />
        <GuideTableOfContents placement="top" items={toc} />
        <HowItWorksSourcesSection />
        <HowItWorksRunSection />
        <HowItWorksGateSection />
        <HowItWorksPriceSection />
        <HowItWorksNameSection />
        <HowItWorksDescriptionSection />
        <HowItWorksStatusesSection />
        <HowItWorksReviewSection />
      </div>
      <GuideTableOfContents placement="rail" items={toc} />
    </div>
  );
}
