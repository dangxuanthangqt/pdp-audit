import { getTranslations } from 'next-intl/server';
import { GroupTabsScroller } from '@/components/features/mismatches/group-tabs-scroller';
import { rulesTabClass } from '@/components/features/rules-reports/rules-section-tabs';
import { GUIDE_PARTS } from './guide-sections';

/**
 * Jump links to the four parts of the guide (same-page anchors, no client code of its own). Two placements, one visible at a
 * time so there is a single "Mục lục" landmark: under xl one row of anchor chips at the top, as on /rules/catalog (scrolls
 * sideways when it does not fit); from xl a column beside the content that stays in view while the long page scrolls.
 */
export async function GuideTableOfContents({ placement }: { placement: 'top' | 'rail' }) {
  const t = await getTranslations('guide.toc');
  if (placement === 'top') {
    return (
      <div className="xl:hidden">
        <GroupTabsScroller label={t('label')}>
          {GUIDE_PARTS.map((part) => (
            <a key={part} href={`#${part}`} className={rulesTabClass(false)}>
              {t(part)}
            </a>
          ))}
        </GroupTabsScroller>
      </div>
    );
  }
  // Rail: same item shape as the sidebar menu (layouts/app/shell.md), muted until hovered; the label is the nav's name.
  return (
    <nav aria-label={t('label')} className="sticky top-5 hidden xl:block">
      <p aria-hidden="true" className="px-3 pb-2 text-xs font-medium text-muted-foreground">{t('label')}</p>
      <ol className="flex flex-col gap-1">
        {GUIDE_PARTS.map((part) => (
          <li key={part}>
            <a
              href={`#${part}`}
              className="flex min-h-10 items-center rounded-xl px-3 text-sm font-medium text-muted-foreground no-underline transition-colors hover:bg-item-hover hover:text-foreground"
            >
              {t(part)}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
