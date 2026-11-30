'use client';

import type { ReactNode } from 'react';
import { keepModalOpenForToasts } from './toast';
import { Dialog, DialogCloseButton, DialogDescription, DialogOverlay, DialogPrimitive, DialogTitle, useRestoreFocus } from './dialog';

interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Required: names the dialog for screen readers. */
  title: string;
  description?: string;
  children: ReactNode;
}

/** Right-hand side sheet. Focus is trapped while open, Esc / scrim / close button dismiss, focus returns to the trigger. */
export function Drawer({ open, onOpenChange, title, description, children }: DrawerProps) {
  const restoreFocus = useRestoreFocus();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogOverlay />
        <DialogPrimitive.Content
          {...restoreFocus}
          onInteractOutside={keepModalOpenForToasts}
          {...(description ? {} : { 'aria-describedby': undefined })}
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg animate-[drawer-in_var(--motion-base)_var(--motion-ease)] flex-col border-l border-border-strong bg-card text-card-foreground shadow-lg"
        >
          <header className="flex items-start justify-between gap-4 border-b border-border p-4">
            <div className="min-w-0">
              <DialogTitle className="font-heading text-base font-semibold text-foreground">{title}</DialogTitle>
              {description ? (
                <DialogDescription className="mt-1 text-sm text-foreground-muted">{description}</DialogDescription>
              ) : null}
            </div>
            <DialogCloseButton />
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
