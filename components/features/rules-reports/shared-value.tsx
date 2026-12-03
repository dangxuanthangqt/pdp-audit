import { useLocale, useTranslations } from 'next-intl';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { cn } from '@/lib/ui/cn';
import { DecisionLabel } from './decision-label';
import { RuleIssueLines } from './rule-issue-lines';
import type { Scalar, SharedValueView } from './shared-value-view';

const TD = 'border-b border-border px-3 py-2 align-top';
/** Data cells keep room for a short value (a field name, a date rule) instead of being squeezed by a long note. */
const CELL = `${TD} min-w-44 max-w-[28rem]`;
const scalarText = (v: Scalar) => (v === null ? 'null' : String(v));

/** A value inside a table cell: compact (a list is one line in its stored order, a nested table stays a table). */
function CellValue({ value, label }: { value: SharedValueView; label: string }) {
  if (value.kind === 'absent') return <span className="text-muted-foreground">–</span>;
  if (value.kind === 'scalar') return <span className="wrap-anywhere">{scalarText(value.value)}</span>;
  if (value.kind === 'list') {
    return (
      <span className="wrap-anywhere">
        {value.items.map((i, n) => (
          <span key={i.path}>{n ? ', ' : ''}{scalarText(i.value)}</span>
        ))}
        {value.items.flatMap((i) => i.issues).length ? <RuleIssueLines issues={value.items.flatMap((i) => i.issues)} className="mt-1" /> : null}
      </span>
    );
  }
  return <SharedTable value={value} label={label} />;
}

/** Keyed lists and maps (occasions, columns, pattern sets…) as a table: the row key first, its decision and issues under it. */
function SharedTable({ value, label }: { value: Extract<SharedValueView, { kind: 'table' }>; label: string }) {
  const t = useTranslations('rules.shared');
  const locale = useLocale();
  return (
    <ScrollFadeRegion label={label}>
      <table className="w-full border-collapse text-sm" lang="en">
        <thead>
          <tr>
            <th scope="col" className={cn(TABLE_TH, 'text-left')}><span lang={locale}>{t('keyColumn')}</span></th>
            {value.columns.map((c) => <th key={c.key} scope="col" className={cn(TABLE_TH, 'text-left font-mono')}>{c.key}</th>)}
          </tr>
        </thead>
        <tbody>
          {value.rows.map((row) => (
            <tr key={row.path}>
              {/* min-w + break-words: `wrap-anywhere` lets a table squeeze this column to a few letters (a nested table broke "religious-christmas-cards-decor" one character per line). break-words only splits a word that does not fit. */}
              <th scope="row" className={cn(TD, 'min-w-40 text-left font-medium')}>
                <span className="break-words">{row.key}</span>
                <DecisionLabel decision={row.decision} className="mt-1 font-normal" />
                <RuleIssueLines issues={row.issues} className="mt-1 font-normal" />
              </th>
              {value.columns.map((c) => (
                // A nested table takes the room it needs: capped at 28rem its last column was cut off.
                <td key={c.key} className={row.cells[c.key]?.kind === 'table' ? `${TD} min-w-44` : CELL}><CellValue value={row.cells[c.key] ?? { kind: 'absent' }} label={`${label} ${row.key} ${c.key}`} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollFadeRegion>
  );
}

/** One value of a shared unit, laid out to read, never as YAML: a number, a list in its stored order, or a table. */
export function SharedValue({ value, label }: { value: SharedValueView; label: string }) {
  const t = useTranslations('rules.shared');
  if (value.kind === 'absent') return <p className="text-sm text-muted-foreground">{t('notSet')}</p>;
  if (value.kind === 'scalar') return <p lang="en" className="num text-sm font-medium">{scalarText(value.value)}</p>;
  if (value.kind === 'table') return <SharedTable value={value} label={label} />;
  return (
    <ol lang="en" className="columns-2 gap-6 text-sm sm:columns-3 lg:columns-4 2xl:columns-5">
      {value.items.map((item, n) => (
        <li key={item.path} className="break-inside-avoid py-0.5">
          <span className="num mr-1.5 text-xs text-muted-foreground">{n + 1}.</span>
          <span className="wrap-anywhere">{scalarText(item.value)}</span>
          <DecisionLabel decision={item.decision} />
          <RuleIssueLines issues={item.issues} />
        </li>
      ))}
    </ol>
  );
}
