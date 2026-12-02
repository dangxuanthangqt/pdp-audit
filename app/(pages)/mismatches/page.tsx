import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { GroupTabsScroller } from '@/components/features/mismatches/group-tabs-scroller';
import { GROUP_KINDS, loadMismatches, parseGroup } from '@/components/features/mismatches/load-mismatches';
import { MismatchGroupTable } from '@/components/features/mismatches/mismatch-group-table';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { Panel } from '@/components/features/shared/panel';
import { PageHeader } from '@/components/shell/page-header';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('mismatches');
  return { title: t('title') };
}

/** Same weight on every tab so switching never shifts the row; selected = --tab-selected. gap-1 shows the space before the count (flex drops it). */
const tabClass = (isSelected: boolean) =>
  cn(
    'inline-flex h-11 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors md:h-10',
    isSelected ? 'bg-tab-selected text-foreground' : 'text-foreground/70 hover:bg-foreground/5 hover:text-foreground',
  );

export default async function MismatchesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const selected = parseGroup((await searchParams).group);
  const loaded = await loadMismatches();
  const t = await getTranslations('mismatches');
  const tFilter = await getTranslations('common.filter');
  const header = <PageHeader title={t('title')} description={t('description')} />;
  if (loaded.state !== 'ok') return <>{header}<LoadProblem problem={loaded} /></>;

  const groups = loaded.data.filter((g) => !selected || g.kind === selected);
  return (
    <>
      {header}
      <GroupTabsScroller label={t('groupsNav')}>
        <Link href="/mismatches" aria-current={selected === null ? 'page' : undefined} className={tabClass(selected === null)}>
          {tFilter('all')}
        </Link>
        {GROUP_KINDS.map((k) => {
          const count = loaded.data.find((g) => g.kind === k)?.items.length ?? 0;
          return (
            <Link key={k} href={`/mismatches?group=${k}`} aria-current={selected === k ? 'page' : undefined} className={tabClass(selected === k)}>
              {t(`group.${k}`)} <span className="num text-foreground/70">({formatInteger(count)})</span>
            </Link>
          );
        })}
      </GroupTabsScroller>
      {groups.map((g) => (
        <Panel key={g.kind} id={`group-${g.kind}`} title={t(`group.${g.kind}`)} hint={t('productCount', { n: g.items.length, shown: formatInteger(g.items.length) })}>
          <p lang="en" className="-mt-1 text-xs text-pretty text-muted-foreground">{g.label}</p>
          {g.kind === 'duplicate_title' ? <p className="-mt-1 text-xs text-pretty text-muted-foreground">{t('duplicateTitleRule')}</p> : null}
          <MismatchGroupTable group={g} />
        </Panel>
      ))}
    </>
  );
}
