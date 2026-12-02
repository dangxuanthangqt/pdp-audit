import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useChangeSourceLabel } from '@/components/features/rules-reports/use-change-source-label';
import { Panel } from '@/components/features/shared/panel';
import { formatTimestamp } from '@/components/features/shared/format';
import { formatInteger } from '@/i18n/format-integer';
import type { ChangeSetRow } from '@/lib/views/rule-history-read-model';

const en = (chunks: ReactNode) => <span lang="en" className="font-mono text-xs wrap-anywhere">{chunks}</span>;

/** What is being undone: who made the change set, when, from where, why, how much it changed; and, for an undo, which change it reversed. */
export function UndoIntro({ set }: { set: ChangeSetRow }) {
  const t = useTranslations('rulesUndo');
  const label = useChangeSourceLabel();
  const id = String(set.id);
  return (
    <Panel title={t('intro.title', { id })} id="undo-target">
      <div className="flex max-w-prose flex-col gap-1.5 text-sm text-pretty">
        <p>{t.rich('intro.summary', { id, actor: set.actor, at: formatTimestamp(set.at), source: label(set.source), en })}</p>
        {set.reason ? <p className="text-muted-foreground">{t('intro.reason', { reason: set.reason })}</p> : null}
        <p className="text-muted-foreground">
          {t('scope', { id, units: set.unitCount, unitsShown: formatInteger(set.unitCount), leaves: set.changeCount, leavesShown: formatInteger(set.changeCount) })}
        </p>
        {set.undoOf !== null ? <p className="text-foreground">{t('redo', { id, target: String(set.undoOf) })}</p> : null}
      </div>
    </Panel>
  );
}
