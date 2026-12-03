import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { LINK_CHIP } from '@/components/ui/link-chip-classes';
import { Fragment, type ReactNode } from 'react';
import { UndoChangeSetLink } from '@/components/features/rules-edit/history/undo-change-set-link';
import { ChangeSetOrigin } from '@/components/features/rules-edit/history/change-set-origin';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { formatTimestamp } from '@/components/features/shared/format';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import type { LeafView, OpenChangeSetView, RuleHistoryView } from './rule-history-view-model';
import { changeReasonText } from './rule-provenance-text';
import { useChangeSourceLabel } from './use-change-source-label';

const TD = 'border-b border-border px-3 py-2 align-top';
const LEAF_COLUMNS = ['unit', 'path', 'old', 'new'] as const;
const SET_COLUMNS = ['id', 'at', 'actor', 'source', 'reason'] as const;

/** Past this many characters a cell overflows its max-h-40 (about 640 at text-xs), so only then it takes Tab (keyboard scroll). */
const SCROLLS_AT = 400;

/** A stored JSON value as written (null = absent), scrollable when long; `v<n>` is its structure version. */
function JsonCell({ json, version, position, label }: { json: string | null; version: number | null; position: number | null; label: string }) {
  const t = useTranslations('rules.history');
  if (json === null) return <span className="text-muted-foreground">{t('noValue')}</span>;
  return (
    <div className="flex flex-col gap-1">
      <pre lang="en" tabIndex={json.length > SCROLLS_AT ? 0 : undefined} aria-label={label} className="max-h-40 max-w-[32rem] overflow-auto rounded-lg bg-item-hover p-2 font-mono text-xs whitespace-pre-wrap wrap-anywhere">{json}</pre>
      <span className="font-mono text-xs text-muted-foreground">{[version !== null ? `v${version}` : '', position !== null ? `#${position}` : ''].filter(Boolean).join(' · ')}</span>
    </div>
  );
}

function LeafRows({ leaves }: { leaves: readonly LeafView[] }) {
  const t = useTranslations('rules');
  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr>
          {LEAF_COLUMNS.map((key) => <th key={key} scope="col" className={cn(TABLE_TH, 'text-left')}>{t(`history.leafColumns.${key}`)}</th>)}
        </tr>
      </thead>
      <tbody>
        {leaves.map((l) => (
          <tr key={l.id}>
            <th scope="row" className={cn(TD, 'text-left font-normal')}>
              {l.unitHref ? <Link href={l.unitHref} lang="en" className={cn(LINK_CHIP, 'font-mono')}>{l.unit}</Link> : <span lang="en" className="font-mono text-xs">{l.unit}</span>}
            </th>
            <td className={cn(TD, 'font-mono text-xs')}>{l.path ? <span lang="en" className="wrap-anywhere">{l.path}</span> : <span className="font-sans text-muted-foreground">{t('recent.wholeUnit')}</span>}</td>
            <td className={TD}><JsonCell json={l.oldJson} version={l.oldSchemaVersion} position={l.oldPosition} label={t('history.oldValueLabel', { unit: l.unit, path: l.path })} /></td>
            <td className={TD}><JsonCell json={l.newJson} version={l.newSchemaVersion} position={l.newPosition} label={t('history.newValueLabel', { unit: l.unit, path: l.path })} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function OpenSet({ open, unitFiltered }: { open: OpenChangeSetView; unitFiltered: boolean }) {
  const t = useTranslations('rules.history');
  return (
    <div className="flex flex-col gap-3">
      <UndoChangeSetLink set={open.set} unitFiltered={unitFiltered} />
      <p className="text-sm font-medium text-heading">
        {t.rich('openSet', {
          shown: formatInteger(open.leaves.length),
          num: (chunks: ReactNode) => <span className="num font-normal text-muted-foreground">{chunks}</span>,
        })}
      </p>
      <LeafRows leaves={open.leaves} />
    </div>
  );
}

/** One page of change sets, newest first; the opened set (`?set=`) shows its leaves under its row. */
export function RuleHistoryTable({ history }: { history: Pick<RuleHistoryView, 'changeSets' | 'openSet' | 'filter'> }) {
  const t = useTranslations('rules.history');
  const sourceLabel = useChangeSourceLabel();
  const { rows } = history.changeSets;
  return (
    <ScrollFadeRegion label={t('changeSets')}>
      <table className="w-full min-w-[44rem] border-collapse text-sm">
        <thead>
          <tr>
            {SET_COLUMNS.map((key) => <th key={key} scope="col" className={cn(TABLE_TH, 'text-left')}>{t(`columns.${key}`)}</th>)}
            <th scope="col" className={cn(TABLE_TH, 'text-right')}>{t('columns.changeCount')}</th>
            <th scope="col" className={TABLE_TH}><span className="sr-only">{t('columns.open')}</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <Fragment key={s.id}>
              <tr className={cn('transition-colors', s.open ? 'bg-item-hover' : 'hover:bg-item-hover')}>
                <th scope="row" className={cn(TD, 'num text-left font-normal')}>{s.id}</th>
                <td className={cn(TD, 'num whitespace-nowrap')}>{formatTimestamp(s.at)}</td>
                <td className={cn(TD, 'font-mono text-xs whitespace-nowrap')} lang="en">{s.actor}</td>
                {/* min-w-44: the origin line (file name, sha) wraps anywhere, so without a floor the column shrinks to a few characters. */}
                <td className={cn(TD, 'min-w-44')}>
                  {sourceLabel(s.source)}
                  <ChangeSetOrigin sourceRef={s.sourceRef} undoneBy={s.undoneBy} />
                </td>
                <td className={cn(TD, 'min-w-56 text-pretty')}>{s.reason ? <ChangeReason source={s.source} reason={s.reason} /> : '–'}</td>
                <td className={cn(TD, 'num text-right')}>{s.changeCount}</td>
                <td className={TD}>
                  <Link href={s.open && history.openSet ? history.openSet.closeHref : s.openHref} scroll={false} aria-expanded={s.open} aria-label={t(s.open ? 'closeLabel' : 'openLabel', { id: String(s.id) })} className={LINK_CHIP}>
                    {s.open ? t('close') : t('open')}
                  </Link>
                </td>
              </tr>
              {s.open && history.openSet ? (
                <tr>
                  <td colSpan={7} className="border-b border-border px-3 py-3"><OpenSet open={history.openSet} unitFiltered={history.filter.unit !== null} /></td>
                </tr>
              ) : null}
            </Fragment>
          ))}
        </tbody>
      </table>
    </ScrollFadeRegion>
  );
}

/** The reasons the app writes itself are translated; a reason typed by a person is shown as written. */
function ChangeReason({ source, reason }: { source: string; reason: string }) {
  const t = useTranslations('rules.history.reasonText');
  const shown = changeReasonText(source, reason);
  return 'raw' in shown ? shown.raw : t(shown.key, shown.values);
}
