'use client';

import * as PopoverPrimitive from '@radix-ui/react-popover';
import { Info } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useId, type ReactNode } from 'react';
import { HELP_TOKENS, helpKeyOf } from '@/components/features/guide-rule-file/field-meaning-keys';
import { LINK_CHIP } from '@/components/ui/link-chip-classes';
import { RULE_FILE_GUIDE_ROUTE } from '../rules-edit-routes';
import { NamePatternSymbols } from './name-pattern-symbols';

const PARTS = ['what', 'example', 'ifWrong'] as const;

/**
 * The ⓘ beside the name of a main field: a button that opens what the field is for, an example and what happens when it is
 * wrong. Clicking (or Enter / Space / a tap) is the way in; Esc closes and returns focus to the button. The one-line summary
 * is the button's description, so a screen reader hears it on focus. The words live in `guideRuleFile.fieldHelp.<key>`, the
 * same key space as the rules-file guide. A field with no help renders nothing.
 */
export function SettingHelp({ template, name }: { template: string; name?: ReactNode }) {
  const key = helpKeyOf(template);
  if (!key) return null;
  return <SettingHelpButton helpKey={key} name={typeof name === 'string' ? name : undefined} />;
}

function SettingHelpButton({ helpKey, name }: { helpKey: string; name?: string }) {
  const t = useTranslations('rulesProfileEdit.help');
  // The keys are built from HELP_KEYS (the test proves each exists in both languages), so they are plain strings here.
  const tHelp = useTranslations('guideRuleFile.fieldHelp') as unknown as (key: string, values?: Record<string, string>) => string;
  const id = useId();
  const summaryId = `${id}-summary`;
  const titleId = `${id}-title`;
  return (
    <PopoverPrimitive.Root>
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label={name ? t('button', { name }) : t('buttonNoName')}
          aria-describedby={summaryId}
          className="ml-1 inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full align-middle text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
        >
          <Info aria-hidden="true" className="size-4" />
        </button>
      </PopoverPrimitive.Trigger>
      {/* aria-hidden: read as the button's description on focus, not a second time as text in browse mode */}
      <span id={summaryId} aria-hidden="true" className="sr-only">{tHelp(`${helpKey}.short`)}</span>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          collisionPadding={8}
          aria-labelledby={titleId}
          className="z-50 flex max-h-(--radix-popover-content-available-height) w-88 max-w-(--radix-popover-content-available-width) flex-col gap-3 overflow-y-auto rounded-2xl border border-border bg-surface-overlay p-4 text-sm text-foreground shadow-popover outline-hidden"
        >
          <p id={titleId} className="font-medium text-pretty text-heading">{tHelp(`${helpKey}.short`)}</p>
          {PARTS.map((part) => (
            <div key={part} className="flex flex-col gap-0.5">
              <p className="text-xs font-medium text-muted-foreground">{t(part)}</p>
              <p className="text-pretty">{tHelp(`${helpKey}.${part}`, HELP_TOKENS)}</p>
            </div>
          ))}
          {helpKey === 'patterns' ? <NamePatternSymbols /> : null}
          <Link href={RULE_FILE_GUIDE_ROUTE} target="_blank" className={`${LINK_CHIP} w-fit`}>{t('guide')}</Link>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
