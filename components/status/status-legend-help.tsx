'use client';

import * as PopoverPrimitive from '@radix-ui/react-popover';
import { HelpCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { GUIDE_STATUSES } from '@/components/features/guide/guide-sections';
import { richBold } from '@/components/ui/rich-bold';
import { StatusBadge } from './status-badge';

/**
 * "?" button for the header of a result column: opens the six result labels with what each one means, so a new user does
 * not have to leave the table for the Guide. The sentences are the Guide's own (`guide.glossary.status.<status>`), not a copy.
 */
export function StatusLegendHelp() {
  const t = useTranslations('common.statusLegend');
  const glossary = useTranslations('guide.glossary.status');
  return (
    <PopoverPrimitive.Root>
      <PopoverPrimitive.Trigger
        aria-label={t('label')}
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-hidden transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <HelpCircle aria-hidden="true" className="size-4" />
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={8}
          collisionPadding={8}
          className="z-50 max-h-(--radix-popover-content-available-height) w-96 max-w-(--radix-popover-content-available-width) overflow-auto rounded-2xl border border-border bg-surface-overlay p-4 text-sm font-normal text-foreground shadow-popover outline-hidden"
        >
          <p className="mb-3 font-semibold text-heading">{t('title')}</p>
          <ul className="flex flex-col gap-3">
            {GUIDE_STATUSES.map(({ status }) => (
              <li key={status} className="flex flex-col items-start gap-1">
                <StatusBadge status={status} size="sm" />
                <span className="text-pretty">{glossary.rich(status, { b: richBold })}</span>
              </li>
            ))}
          </ul>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
