import Link from 'next/link';
import { GroupTabsScroller } from '@/components/features/mismatches/group-tabs-scroller';
import { GROUP_KINDS, loadMismatches, parseGroup } from '@/components/features/mismatches/load-mismatches';
import { MismatchGroupTable } from '@/components/features/mismatches/mismatch-group-table';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { Panel } from '@/components/features/shared/panel';
import { PageHeader } from '@/components/shell/page-header';
import { cn } from '@/lib/ui/cn';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sản phẩm lệch nguồn' };

const GROUP_LABEL: Record<(typeof GROUP_KINDS)[number], string> = {
  grid_only: 'Chỉ có trên trang live',
  shopify_only: 'Chỉ có trong Shopify',
  not_in_odoo: 'Có trên site, không có trong Odoo',
  duplicate_title: 'Trùng tên',
};

/** Thousands separator like /collections (collections-table.tsx). */
const formatCount = (n: number) => n.toLocaleString('en-US');

/** Same weight on every tab so switching never shifts the row; selected = --tab-selected. gap-1 shows the space before the count (flex drops it). */
const tabClass = (isSelected: boolean) =>
  cn(
    'inline-flex h-11 shrink-0 items-center gap-1 rounded-button px-3 text-sm font-medium whitespace-nowrap transition-colors md:h-10',
    isSelected ? 'bg-tab-selected text-foreground' : 'text-foreground/70 hover:bg-foreground/5 hover:text-foreground',
  );

export default async function MismatchesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const selected = parseGroup((await searchParams).group);
  const loaded = await loadMismatches();
  const header = <PageHeader title="Sản phẩm lệch nguồn" description="Sản phẩm xuất hiện ở nguồn này nhưng không khớp ở nguồn kia. SKU chỉ có trong Odoo không nằm trong danh sách này." />;
  if (loaded.state !== 'ok') return <>{header}<LoadProblem problem={loaded} /></>;

  const groups = loaded.data.filter((g) => !selected || g.kind === selected);
  return (
    <>
      {header}
      <GroupTabsScroller label="Lọc theo nhóm">
        <Link href="/mismatches" aria-current={selected === null ? 'page' : undefined} className={tabClass(selected === null)}>
          Tất cả
        </Link>
        {GROUP_KINDS.map((k) => {
          const count = loaded.data.find((g) => g.kind === k)?.items.length ?? 0;
          return (
            <Link key={k} href={`/mismatches?group=${k}`} aria-current={selected === k ? 'page' : undefined} className={tabClass(selected === k)}>
              {GROUP_LABEL[k]} <span className="num text-foreground/70">({formatCount(count)})</span>
            </Link>
          );
        })}
      </GroupTabsScroller>
      {groups.map((g) => (
        <Panel key={g.kind} id={`group-${g.kind}`} title={GROUP_LABEL[g.kind]} hint={`${formatCount(g.items.length)} sản phẩm`}>
          <p lang="en" className="-mt-1 text-xs text-pretty text-muted-foreground">{g.label}</p>
          <MismatchGroupTable group={g} />
        </Panel>
      ))}
    </>
  );
}
