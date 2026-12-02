'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, type ComponentPropsWithoutRef } from 'react';
import { cn } from '@/lib/ui/cn';

// Modal frame classes (panel, position, title, description, footer) live in ./dialog-classes (server-safe module).

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogTitle = DialogPrimitive.Title;
export const DialogDescription = DialogPrimitive.Description;

/** Scrim: plain translucent near-black, no blur (overlay.md), fades with the modal. */
export function DialogOverlay({ className, ...props }: ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      className={cn('fixed inset-0 z-40 animate-[fade-in_var(--motion-base)_var(--motion-ease)] bg-foreground/40', className)}
      {...props}
    />
  );
}

/** Close button: icon-only ghost, 44px hit area on touch / 40px from md, accessible name. */
export function DialogCloseButton({ className }: { className?: string }) {
  const t = useTranslations('common.actions');
  return (
    <DialogPrimitive.Close
      aria-label={t('close')}
      className={cn(
        'inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors md:size-10',
        'hover:bg-item-hover hover:text-foreground',
        className,
      )}
    >
      <X aria-hidden="true" className="size-4" />
    </DialogPrimitive.Close>
  );
}

export { DialogPrimitive };

/**
 * Controlled dialogs (opened by state, not by <DialogTrigger>) have no trigger for Radix to hand focus
 * back to. Remember the element that had focus when the dialog opened and restore it on close.
 */
export function useRestoreFocus() {
  const previous = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: () => {
      previous.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      previous.current?.focus();
    },
  };
}
