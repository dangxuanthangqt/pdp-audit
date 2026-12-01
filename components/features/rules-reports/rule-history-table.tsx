import Link from 'next/link';
import { Fragment } from 'react';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { formatTimestamp } from '@/components/features/shared/format';
import { cn } from '@/lib/ui/cn';
import { CHANGE_SOURCE_LABEL } from './labels/rule-label-text-vi';
import type { LeafView, OpenChangeSetView, RuleHistoryView } from './rule-history-view-model';

const TD = 'border-b border-border px-3 py-2 align-top';
const IN_ROW_LINK = 'inline-flex min-h-6 items-center rounded-button px-1 font-medium underline underline-offset-4 transition-colors hover:bg-foreground/8';
const sourceLabel = (s: string) => CHANGE_SOURCE_LABEL[s as keyof typeof CHANGE_SOURCE_LABEL] ?? s;

/** Past this many characters a cell overflows its max-h-40 (about 640 at text-xs), so only then it takes Tab (keyboard scroll). */
const SCROLLS_AT = 400;

/** A stored JSON value as written (null = absent), scrollable when long; `v<n>` is its structure version. */
function JsonCell({ json, version, position, label }: { json: string | null; version: number | null; position: number | null; label: string }) {
  if (json === null) return <span className="text-muted-foreground">(chưa có)</span>;
  return (
    <div className="flex flex-col gap-1">
      <pre lang="en" tabIndex={json.length > SCROLLS_AT ? 0 : undefined} aria-label={label} className="max-h-40 max-w-[32rem] overflow-auto rounded-lg bg-item-hover p-2 font-mono text-xs whitespace-pre-wrap wrap-anywhere">{json}</pre>
      <span className="font-mono text-xs text-muted-foreground">{[version !== null ? `v${version}` : '', position !== null ? `#${position}` : ''].filter(Boolean).join(' · ')}</span>
    </div>
  );
}

function LeafRows({ leaves }: { leaves: readonly LeafView[] }) {
  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr>
          {['Đơn vị', 'Đường dẫn', 'Cũ', 'Mới'].map((h) => <th key={h} scope="col" className={cn(TABLE_TH, 'text-left')}>{h}</th>)}
        </tr>
      </thead>
      <tbody>
        {leaves.map((l) => (
          <tr key={l.id}>
            <th scope="row" className={cn(TD, 'text-left font-normal')}>
              {l.unitHref ? <Link href={l.unitHref} lang="en" className="font-mono text-xs underline underline-offset-4">{l.unit}</Link> : <span lang="en" className="font-mono text-xs">{l.unit}</span>}
            </th>
            <td className={cn(TD, 'font-mono text-xs')}>{l.path ? <span lang="en" className="wrap-anywhere">{l.path}</span> : <span className="font-sans text-muted-foreground">cả đơn vị</span>}</td>
            <td className={TD}><JsonCell json={l.oldJson} version={l.oldSchemaVersion} position={l.oldPosition} label={`Cũ — ${l.unit} ${l.path}`} /></td>
            <td className={TD}><JsonCell json={l.newJson} version={l.newSchemaVersion} position={l.newPosition} label={`Mới — ${l.unit} ${l.path}`} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function OpenSet({ open }: { open: OpenChangeSetView }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-heading">
        Thay đổi trong lần này <span className="num font-normal text-muted-foreground">{open.leaves.length}</span>
      </p>
      <LeafRows leaves={open.leaves} />
    </div>
  );
}

/** One page of change sets, newest first; the opened set (`?set=`) shows its leaves under its row. */
export function RuleHistoryTable({ history }: { history: Pick<RuleHistoryView, 'changeSets' | 'openSet'> }) {
  const { rows } = history.changeSets;
  return (
    <ScrollFadeRegion label="Các lần thay đổi">
      <table className="w-full min-w-[44rem] border-collapse text-sm">
        <thead>
          <tr>
            {['#', 'Thời điểm', 'Ai', 'Nguồn', 'Lý do'].map((h) => <th key={h} scope="col" className={cn(TABLE_TH, 'text-left')}>{h}</th>)}
            <th scope="col" className={cn(TABLE_TH, 'text-right')}>Số thay đổi</th>
            <th scope="col" className={TABLE_TH}><span className="sr-only">Mở</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <Fragment key={s.id}>
              <tr className={cn('transition-colors', s.open ? 'bg-item-hover' : 'hover:bg-item-hover')}>
                <th scope="row" className={cn(TD, 'num text-left font-normal')}>{s.id}</th>
                <td className={cn(TD, 'num whitespace-nowrap')}>{formatTimestamp(s.at)}</td>
                <td className={cn(TD, 'font-mono text-xs')} lang="en">{s.actor}</td>
                <td className={TD}>
                  {sourceLabel(s.source)}
                  {s.sourceRef ? <span lang="en" className="block font-mono text-xs text-muted-foreground wrap-anywhere">{s.sourceRef}</span> : null}
                </td>
                <td className={cn(TD, 'text-pretty')}>{s.reason ?? '–'}</td>
                <td className={cn(TD, 'num text-right')}>{s.changeCount}</td>
                <td className={TD}>
                  <Link href={s.open && history.openSet ? history.openSet.closeHref : s.openHref} scroll={false} aria-expanded={s.open} aria-label={`${s.open ? 'Đóng' : 'Mở'} lần thay đổi #${s.id}`} className={IN_ROW_LINK}>
                    {s.open ? 'Đóng' : 'Mở'}
                  </Link>
                </td>
              </tr>
              {s.open && history.openSet ? (
                <tr>
                  <td colSpan={7} className="border-b border-border px-3 py-3"><OpenSet open={history.openSet} /></td>
                </tr>
              ) : null}
            </Fragment>
          ))}
        </tbody>
      </table>
    </ScrollFadeRegion>
  );
}
