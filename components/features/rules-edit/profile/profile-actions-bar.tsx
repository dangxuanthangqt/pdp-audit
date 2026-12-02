'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatInteger } from '@/i18n/format-integer';
import type { CheckStatus } from './use-profile-check';

export type BarState = CheckStatus | 'needConfiguration' | 'taken';

interface Props {
  state: BarState;
  errors: number;
  warnings: number;
  /** Nothing differs from the rules in use: the status line says so and Review is locked. */
  unchanged: boolean;
  canReview: boolean;
  reviewing: boolean;
  onReview: () => void;
  onRetry: () => void;
  cancelHref: string;
}

/**
 * The line above the buttons says where the check stands in words (it changes text only when the state changes, so a screen
 * reader is not told at every keystroke), then Cancel (a link: leaving is guarded when there is something unsaved) and
 * Review the changes. "Check again" appears only when the check could not be made.
 */
export function ProfileActionsBar({ state, errors, warnings, unchanged, canReview, reviewing, onReview, onRetry, cancelHref }: Props) {
  const t = useTranslations('rulesProfileEdit');
  const tCancel = useTranslations('common.actions');
  const text =
    state === 'needConfiguration' ? t('check.needConfiguration')
    : state === 'taken' ? t('check.taken')
    : state === 'offline' ? t('check.offline')
    : state === 'running' ? t('check.running')
    : state === 'errors' ? t('check.errors', { n: errors, shown: formatInteger(errors) })
    : unchanged ? t('check.idle')
    : state === 'warnings' ? t('check.warnings', { n: warnings, shown: formatInteger(warnings) })
    : state === 'ok' ? t('check.ok')
    : t('check.idle');
  return (
    <div className="flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <p role="status" aria-live="polite" className="min-h-6 text-sm text-foreground">{text}</p>
        {state === 'offline' ? <Button variant="secondary" size="sm" onClick={onRetry}>{t('check.retry')}</Button> : null}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <Button loading={reviewing} disabled={!canReview} onClick={onReview}>{t('review.open')}</Button>
        <Link href={cancelHref} className={buttonVariants({ variant: 'secondary' })}>{tCancel('cancel')}</Link>
      </div>
    </div>
  );
}
