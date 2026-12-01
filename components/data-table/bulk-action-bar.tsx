'use client';

import type { LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { useErrorText } from '@/components/features/shared/use-error-text';
import { useToast } from '@/components/ui/toast';
import { formatInteger } from '@/i18n/format-integer';

export interface BulkAction {
  id: string;
  label: string;
  icon?: LucideIcon;
  variant?: ButtonProps['variant'];
  /** Persist the bulk change. Reject with an Error to show the reason in an error toast. */
  onAction: () => Promise<void>;
}

interface BulkActionBarProps {
  selectedCount: number;
  actions: readonly BulkAction[];
  onClear: () => void;
}

/**
 * Appears while rows are selected (checkbox column + action bar is the bulk pattern for this app).
 * Every action shows a loading state, then a success or error toast. On success the selection is cleared through
 * `onClear` (the rows were handled); on failure it is kept so the user can retry.
 * The live region stays mounted even with nothing selected: a region that appears together with its text is often not announced.
 */
export function BulkActionBar({ selectedCount, actions, onClear }: BulkActionBarProps) {
  const t = useTranslations('common');
  const errorText = useErrorText();
  const { toast } = useToast();
  const [runningId, setRunningId] = useState<string | null>(null);
  async function run(action: BulkAction) {
    setRunningId(action.id);
    try {
      await action.onAction();
      onClear();
      toast({ title: t('bulk.done', { action: action.label }), variant: 'success' });
    } catch (error) {
      toast({
        title: t('actions.failed', { action: action.label }),
        description: errorText(error, true),
        variant: 'error',
      });
    } finally {
      setRunningId(null);
    }
  }

  const selectedText = t('bulk.selected', { n: selectedCount, shown: formatInteger(selectedCount) });
  return (
    <>
      <p role="status" aria-atomic="true" className="sr-only">
        {selectedCount > 0 ? selectedText : ''}
      </p>
      {selectedCount > 0 ? (
        <section
          aria-label={t('bulk.region')}
          // A floating layer (overlay.md): hairline + popover shadow, the only shadow tier for small floating bars (M15).
          className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface px-4 py-2 shadow-popover"
        >
          <p aria-hidden="true" className="mr-auto text-sm font-medium text-foreground">
            {selectedText}
          </p>
          {actions.map(({ id, label, icon: Icon, variant, onAction }) => (
            <Button
              key={id}
              size="sm"
              variant={variant ?? 'secondary'}
              loading={runningId === id}
              disabled={runningId !== null && runningId !== id}
              onClick={() => void run({ id, label, onAction })}
            >
              {Icon && runningId !== id ? <Icon aria-hidden="true" /> : null}
              {label}
            </Button>
          ))}
          <Button size="sm" variant="ghost" disabled={runningId !== null} onClick={onClear}>
            {t('bulk.clear')}
          </Button>
        </section>
      ) : null}
    </>
  );
}
