import { getTranslations } from 'next-intl/server';
import { GUIDE_PAGE_COLUMNS, GuideTableOfContents } from '@/components/features/guide/guide-table-of-contents';
import { PageHeader } from '@/components/shell/page-header';
import { RuleFileDownloadsSection } from './rule-file-downloads-section';
import { RuleFileMistakesSection } from './rule-file-mistakes-section';
import { RuleFilePriceSection } from './rule-file-price-section';
import { RuleFileProfileSection } from './rule-file-profile-section';
import { RuleFileSharedSection } from './rule-file-shared-section';
import { RuleFileStructureSection } from './rule-file-structure-section';
import { RuleFileWorkflowSection } from './rule-file-workflow-section';

/** The seven parts, in order: the id is the anchor and the key of the title under `guideRuleFile.parts`. */
export const RULE_FILE_GUIDE_PARTS = ['structure', 'profile', 'price', 'shared', 'mistakes', 'downloads', 'workflow'] as const;

/**
 * /guide/rule-file: how to write a rules file. A reading page like /guide and the per-screen guides (same column, same
 * contents rail). Fixed content, rendered on each request (the locale cookie picks the language, so the route is dynamic, not prerendered): it reads no database; the field tables come from the file's JSON Schema, the examples from
 * public/rule-examples.
 */
export async function RuleFileGuideBody() {
  const t = await getTranslations('guideRuleFile');
  const sections = await getTranslations('shell.sections');
  const toc = RULE_FILE_GUIDE_PARTS.map((part) => ({ id: part, label: t(`parts.${part}`) }));
  const crumbs = [{ label: sections('dashboard'), href: '/' }, { label: sections('guide'), href: '/guide' }, { label: t('title') }];
  return (
    <div className={GUIDE_PAGE_COLUMNS}>
      <div className="flex min-w-0 flex-col gap-4">
        <PageHeader title={t('title')} description={t('description')} crumbs={crumbs} />
        <GuideTableOfContents placement="top" items={toc} />
        <RuleFileStructureSection />
        <RuleFileProfileSection />
        <RuleFilePriceSection />
        <RuleFileSharedSection />
        <RuleFileMistakesSection />
        <RuleFileDownloadsSection />
        <RuleFileWorkflowSection />
      </div>
      <GuideTableOfContents placement="rail" items={toc} />
    </div>
  );
}
