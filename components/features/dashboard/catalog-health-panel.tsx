import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Panel } from '@/components/features/shared/panel';
import { cn } from '@/lib/ui/cn';
import type { Dashboard } from '@/lib/views/types';
import { CountUpNumber } from './count-up-number';
import { FinalValue } from './final-value';

/** Where a bucket's products are listed: the existing scanned-collections list or the missing-reference panel (no new route). */
const SCANNED_COLLECTIONS = '/collections?scanned=1';

interface Bucket {
  key: keyof Dashboard['health'];
  label: string;
  /** Background utility of the bar segment and the legend dot (token colours, non-text: >= 3:1 on the mint hero). */
  fill: string;
  href?: string;
}

// Mock order: clean, manual only, fail, missing reference only. Buckets do not overlap and add up to tiles.audited.
const BUCKETS: readonly Bucket[] = [
  { key: 'clean', label: 'Không cần xử lý', fill: 'bg-primary' },
  {
    key: 'manual_only',
    label: 'Còn kiểm thủ công',
    fill: 'bg-status-manual',
    href: SCANNED_COLLECTIONS,
  },
  {
    key: 'fail',
    label: 'Có lỗi',
    fill: 'bg-error-text',
    href: SCANNED_COLLECTIONS,
  },
  {
    key: 'noref_only',
    label: 'Chỉ thiếu tham chiếu',
    fill: 'bg-border-control',
    href: '#missing-references',
  },
];

const format = (n: number): string => n.toLocaleString('en-US');

/**
 * "Sức khoẻ catalog" (mock Mint sương hero): products checked, a bar of the four non-overlapping buckets and a ring with
 * the share that needs nothing. The legend entries are the links (the 10 px bar is too small to be the only target);
 * segments repeat the same links for the mouse only.
 */
export function CatalogHealthPanel({ audited, health }: { audited: number; health: Dashboard['health'] }) {
  // One decimal, but never round up to 100% while some product still needs action.
  const rawPct = audited > 0 ? Math.round((1000 * health.clean) / audited) / 10 : 0;
  const cleanPct = health.clean < audited ? Math.min(99.9, rawPct) : rawPct;
  const ringLabel = `${cleanPct.toLocaleString('en-US')}% không cần xử lý`;
  return (
    <Panel id="catalog-health" title="Sức khoẻ catalog" className="dash-enter dash-i-2 bg-linear-to-br from-hero-from to-hero-to">
      <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 flex-col">
          <p className="num text-5xl leading-none font-bold tracking-tight text-heading tabular-nums">
            <CountUpNumber value={audited} />
          </p>
          <p className="mt-2 text-muted-foreground">Sản phẩm đã kiểm tra</p>
          <FinalValue value={audited} />
          <HealthBar health={health} />
          <ul className="mt-3 grid grid-cols-1 gap-x-4 sm:grid-cols-[repeat(2,max-content)] text-sm text-muted-foreground">
            {BUCKETS.map((b) => (
              <li key={b.key}>
                <LegendEntry bucket={b} count={health[b.key]} />
              </li>
            ))}
          </ul>
        </div>
        <div role="img" aria-label={ringLabel} className="dash-ring" style={{ '--ring-value': cleanPct } as CSSProperties}>
          <div className="dash-ring-hole">
            <strong className="num text-2xl leading-tight font-bold text-heading">{cleanPct.toLocaleString('en-US')}%</strong>
            <small className="block max-w-24 text-xs leading-tight text-muted-foreground">không cần xử lý</small>
          </div>
        </div>
      </div>
      <p className="text-sm text-pretty text-muted-foreground">Số liệu tính trên các sản phẩm đã quét và chưa Done.</p>
    </Panel>
  );
}

function HealthBar({ health }: { health: Dashboard['health'] }) {
  return (
    <div aria-hidden="true" className="mt-4 flex h-2.5 gap-0.5">
      {BUCKETS.filter((b) => health[b.key] > 0).map((b) => {
        const style = {
          flexGrow: health[b.key],
          flexBasis: 0,
          minWidth: '0.5rem',
        } satisfies CSSProperties;
        const cls = cn('dash-seg block rounded-full', b.fill);
        return b.href ? <Link key={b.key} href={b.href} tabIndex={-1} className={cls} style={style} /> : <span key={b.key} className={cls} style={style} />;
      })}
    </div>
  );
}

function LegendEntry({ bucket, count }: { bucket: Bucket; count: number }) {
  const body = (
    <>
      <span aria-hidden="true" className={cn('inline-block size-2 shrink-0 rounded-full', bucket.fill)} />
      {bucket.label} <b className="num font-semibold text-foreground">{format(count)}</b>
    </>
  );
  if (!bucket.href || count === 0) return <span className="inline-flex min-h-11 items-center gap-1.5 md:min-h-8">{body}</span>;
  return (
    <Link href={bucket.href} className="inline-flex min-h-11 items-center gap-1.5 md:min-h-8 rounded-sm underline-offset-2 hover:text-foreground hover:underline">
      {body}
    </Link>
  );
}
