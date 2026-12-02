import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { GroupTabsScroller } from '@/components/features/mismatches/group-tabs-scroller';
import { PageHeader } from '@/components/shell/page-header';
import { cn } from '@/lib/ui/cn';
import { RULES_ROUTES } from './rule-links';

// GroupTabsScroller is borrowed from /mismatches (boxed tabs, small-controls.md); move both to components/shared when a
// third page needs it. Same tab look as /mismatches.
export const rulesTabClass = (isSelected: boolean) =>
  cn(
    'inline-flex h-11 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors md:h-10',
    isSelected ? 'bg-tab-selected text-foreground' : 'text-foreground/70 hover:bg-foreground/5 hover:text-foreground',
  );

/** The 4 tabs, in order (hrefs: rule-links.ts RULES_ROUTES; words: `rules.tabs.*`). */
const TABS = ['productTypes', 'catalog', 'shared', 'history'] as const;
export type RulesTab = (typeof TABS)[number];

/** The 4 Rules pages share this: one h1 "Quy tắc", the section tabs (the current one `aria-current="page"`). */
export function RulesSectionTabs({ current }: { current: RulesTab }) {
  const t = useTranslations('rules');
  return (
    <GroupTabsScroller label={t('title')}>
      {TABS.map((tab) => (
        <Link key={tab} href={RULES_ROUTES[tab]} aria-current={tab === current ? 'page' : undefined} className={rulesTabClass(tab === current)}>
          {t(`tabs.${tab}`)}
        </Link>
      ))}
    </GroupTabsScroller>
  );
}

/** Header + tabs of a Rules page, then its content (the state banner and the blocks). `actions`: buttons at the top right of the header. */
export function RulesPageFrame({ current, actions, children }: { current: RulesTab; actions?: ReactNode; children?: ReactNode }) {
  const tSection = useTranslations('shell.sections');
  const t = useTranslations('rules');
  const crumbs = current === 'productTypes'
    ? undefined
    : [{ label: tSection('dashboard'), href: '/' }, { label: t('title'), href: RULES_ROUTES.productTypes }, { label: t(`tabs.${current}`) }];
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} crumbs={crumbs} actions={actions} />
      <RulesSectionTabs current={current} />
      {children}
    </>
  );
}
