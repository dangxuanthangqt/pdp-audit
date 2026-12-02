'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { Dialog, DialogClose, DialogDescription, DialogOverlay, DialogPrimitive, DialogTitle, useRestoreFocus } from '@/components/ui/dialog';
import { dialogDescriptionClasses, dialogFooterClasses, dialogPanelClasses, dialogPositionClasses, dialogTitleClasses } from '@/components/ui/dialog-classes';
import { cn } from '@/lib/ui/cn';
import { newProfileHref } from '../rules-edit-routes';
import { templateSuggestions, type TemplateProfile } from './template-suggestions';

interface Props {
  /** The new configuration (the Odoo value); null: closed. */
  configuration: string | null;
  profiles: readonly TemplateProfile[];
  onClose: () => void;
}

/**
 * "Create profile" for a configuration no product type covers: pick the profile to start from (a searchable list, the best
 * matches first, or a blank profile), then open the add page with the configuration filled in. Nothing is written here.
 */
export function CreateProfileFromValueDialog({ configuration, profiles, onClose }: Props) {
  const t = useTranslations('rulesOdooNotes.create');
  const tCancel = useTranslations('common.actions');
  const restoreFocus = useRestoreFocus();
  const id = useId();
  const [from, setFrom] = useState('');
  const options = useMemo<ComboboxOption[]>(() => {
    const suggested = configuration === null ? [] : templateSuggestions(configuration, profiles);
    const rest = profiles.filter((p) => !suggested.includes(p));
    return [
      { value: '', label: t('blank') },
      ...suggested.map((p) => ({ value: p.slug, label: t('suggested', { name: p.configuration }) })),
      ...rest.map((p) => ({ value: p.slug, label: p.configuration })),
    ];
  }, [configuration, profiles, t]);
  const tags = { en: (chunks: ReactNode) => <span lang="en">{chunks}</span> };

  return (
    <Dialog open={configuration !== null} onOpenChange={(open) => { if (!open) { setFrom(''); onClose(); } }}>
      <DialogPrimitive.Portal>
        <DialogOverlay />
        <DialogPrimitive.Content {...restoreFocus} className={cn(dialogPanelClasses, dialogPositionClasses)}>
          <DialogTitle className={cn(dialogTitleClasses, 'wrap-anywhere')}>{t.rich('title', { value: configuration ?? '', ...tags })}</DialogTitle>
          <DialogDescription className={dialogDescriptionClasses}>{t('hint')}</DialogDescription>
          <div className="mt-4 flex min-w-0 flex-col gap-1.5">
            <label htmlFor={`${id}-from`} className="text-sm font-medium text-foreground">{t('from')}</label>
            <Combobox id={`${id}-from`} value={from} onChange={setFrom} options={options} searchPlaceholder={t('search')} emptyText={t('empty')} />
          </div>
          <div className={dialogFooterClasses}>
            <DialogClose asChild>
              <Button variant="secondary">{tCancel('cancel')}</Button>
            </DialogClose>
            <Link href={newProfileHref({ from: from || undefined, configuration: configuration ?? undefined })} className={buttonVariants()}>{t('open')}</Link>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
