import { Undo2 } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { historyFilterHref, undoHref } from '@/components/features/rules-reports/rule-links';
import { buttonVariants } from '@/components/ui/button';
import { LINK_CHIP } from '@/components/ui/link-chip-classes';
import { formatInteger } from '@/i18n/format-integer';
import type { ChangeSetRow } from '@/lib/views/rule-history-read-model';

/**
 * The head of an opened change set: what the WHOLE set changed (the table below may show one unit only, an undo puts
 * every unit back), then either the way to undo it, or in words why there is none (the app wrote it, or it was undone).
 * The way to undo is a link, not a button: it goes to the screen that reviews the undo.
 */
export function UndoChangeSetLink({ set, unitFiltered }: { set: ChangeSetRow; unitFiltered: boolean }) {
  const t = useTranslations('rulesUndo');
  const openLabel = useTranslations('rules.history');
  const id = String(set.id);
  return (
    <div className="flex flex-col items-start gap-2 text-sm">
      <p className="text-pretty text-muted-foreground">
        {t('scope', { id, units: set.unitCount, unitsShown: formatInteger(set.unitCount), leaves: set.changeCount, leavesShown: formatInteger(set.changeCount) })}
        {set.undoable && unitFiltered ? ` ${t('scopeFiltered')}` : null}
      </p>
      {set.undoable ? (
        <Link href={undoHref(set.id)} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          <Undo2 aria-hidden="true" />
          {t('link')}
        </Link>
      ) : set.undoneBy !== null ? (
        <p className="flex flex-wrap items-center gap-2 text-pretty text-heading">
          {t('alreadyUndone', { id: String(set.undoneBy) })}
          <Link href={historyFilterHref({ set: set.undoneBy })} scroll={false} className={LINK_CHIP}>{openLabel('openLabel', { id: String(set.undoneBy) })}</Link>
        </p>
      ) : (
        <p className="text-pretty text-muted-foreground">{t('notPossible')}</p>
      )}
    </div>
  );
}
