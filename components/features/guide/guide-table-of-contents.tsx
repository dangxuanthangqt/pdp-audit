import { getTranslations } from 'next-intl/server';
import { GroupTabsScroller } from '@/components/features/mismatches/group-tabs-scroller';
import { rulesTabClass } from '@/components/features/rules-reports/rules-section-tabs';

/**
 * Columns of a guide page: the reading column stops at 56rem (lines ~72ch); from xl the contents rail (16rem, so the longest
 * section titles stay on one line) sits beside it. Used by /guide and every /guide/<screen>.
 */
export const GUIDE_PAGE_COLUMNS =
  'flex max-w-[56rem] flex-col gap-4 xl:grid xl:max-w-[calc(56rem+18rem)] xl:grid-cols-[minmax(0,56rem)_16rem] xl:items-start xl:gap-x-8';

/** One jump link: the anchor id and its text (the title of the h2 it jumps to). */
export interface TocItem {
  id: string;
  label: string;
}

/**
 * Jump links to the parts of a guide page (same-page anchors, no client code of its own): /guide and every /guide/<screen>.
 * Two placements, one visible at a time so there is a single "Mục lục" landmark: under xl one row of anchor chips at the top,
 * as on /rules/catalog (scrolls sideways when it does not fit); from xl a column beside the content that stays in view while
 * the long page scrolls.
 */
export async function GuideTableOfContents({ placement, items }: { placement: 'top' | 'rail'; items: readonly TocItem[] }) {
  const t = await getTranslations('guide.toc');
  if (placement === 'top') {
    return (
      <div className="xl:hidden">
        <GroupTabsScroller label={t('label')}>
          {items.map(({ id, label }) => (
            <a key={id} href={`#${id}`} className={rulesTabClass(false)}>
              {label}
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
        {items.map(({ id, label }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              className="flex min-h-10 items-center rounded-xl px-3 text-sm font-medium text-pretty text-muted-foreground no-underline transition-colors hover:bg-item-hover hover:text-foreground"
            >
              {label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
