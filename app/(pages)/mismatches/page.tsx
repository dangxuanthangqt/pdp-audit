import Link from 'next/link';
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

export default async function MismatchesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const selected = parseGroup((await searchParams).group);
  const loaded = await loadMismatches();
  const header = <PageHeader title="Sản phẩm lệch nguồn" description="Sản phẩm xuất hiện ở nguồn này nhưng không khớp ở nguồn kia. SKU chỉ có trong Odoo không nằm trong danh sách này." />;
  if (loaded.state !== 'ok') return <>{header}<LoadProblem problem={loaded} /></>;

  const groups = loaded.data.filter((g) => !selected || g.kind === selected);
  const tab = 'inline-flex min-h-11 items-center rounded-button border px-4 text-sm font-semibold';
  return (
    <>
      {header}
      <nav aria-label="Lọc theo nhóm" className="flex flex-wrap gap-2">
        <Link href="/mismatches" aria-current={selected === null ? 'page' : undefined} className={cn(tab, selected === null ? 'border-primary bg-primary-tint text-on-primary-tint' : 'border-border-input')}>
          Tất cả
        </Link>
        {GROUP_KINDS.map((k) => {
          const count = loaded.data.find((g) => g.kind === k)?.items.length ?? 0;
          return (
            <Link key={k} href={`/mismatches?group=${k}`} aria-current={selected === k ? 'page' : undefined} className={cn(tab, selected === k ? 'border-primary bg-primary-tint text-on-primary-tint' : 'border-border-input')}>
              {GROUP_LABEL[k]} ({count})
            </Link>
          );
        })}
      </nav>
      {groups.map((g) => (
        <Panel key={g.kind} id={`group-${g.kind}`} title={GROUP_LABEL[g.kind]} hint={`${g.items.length} sản phẩm`}>
          <p lang="en" className="text-xs text-foreground-muted">{g.label}</p>
          <MismatchGroupTable group={g} />
        </Panel>
      ))}
    </>
  );
}
