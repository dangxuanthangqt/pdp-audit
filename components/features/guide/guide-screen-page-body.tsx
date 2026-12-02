import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/shell/page-header';
import { guideAnchors, guideScreenTitle } from './guide-screen-anchors';
import { GUIDE_SCREEN_PAGES } from './guide-screen-pages';
import { GuideScreenRelatedLinks } from './guide-screen-related-links';
import { GuideScreenPartPanel, GuideScreenSectionPanel } from './guide-screen-sections';
import { GUIDE_SECTION_IDS, type GuideScreenSlug } from './guide-screen-spec-types';
import { guideTextKey } from './guide-screen-ui-label';
import { GUIDE_PAGE_COLUMNS, GuideTableOfContents } from './guide-table-of-contents';

/**
 * A per-screen guide page (/guide/<slug>): header, table of contents over its h2s, sections 1–6 in the fixed order of
 * phase 06 (a page with tabs: purpose, one card per tab, shared situations), then "Xem thêm". Same reading column and
 * sticky contents rail as /guide.
 */
export async function GuideScreenPageBody({ slug }: { slug: GuideScreenSlug }) {
  const page = GUIDE_SCREEN_PAGES[slug];
  const { spec, namespace } = page;
  const t = await getTranslations();
  const sections = await getTranslations('shell.sections');
  const topLevel = new Set<string>([...GUIDE_SECTION_IDS, ...(spec.parts ?? []).map((part) => part.id), 'related']);
  const toc = (await guideAnchors(spec)).filter((a) => topLevel.has(a.id)).map((a) => ({ id: a.id, label: a.title }));
  const context = { slug, namespace, path: '' };
  const crumbs = [
    { label: sections('dashboard'), href: '/' },
    { label: sections('guide'), href: '/guide' },
    { label: t(page.name) },
  ];
  return (
    <div className={GUIDE_PAGE_COLUMNS}>
      <div className="flex min-w-0 flex-col gap-4">
        <PageHeader title={await guideScreenTitle(slug)} description={t(guideTextKey(namespace, 'description'))} crumbs={crumbs} />
        <GuideTableOfContents placement="top" items={toc} />
        <GuideScreenSectionPanel sections={spec} id="purpose" context={context} />
        {spec.parts ? (
          <>
            {spec.parts.map((part) => <GuideScreenPartPanel key={part.id} part={part} context={context} />)}
            <GuideScreenSectionPanel sections={spec} id="states" context={context} />
          </>
        ) : (
          GUIDE_SECTION_IDS.filter((id) => id !== 'purpose').map((id) => <GuideScreenSectionPanel key={id} sections={spec} id={id} context={context} />)
        )}
        <GuideScreenRelatedLinks slug={slug} />
      </div>
      <GuideTableOfContents placement="rail" items={toc} />
    </div>
  );
}
