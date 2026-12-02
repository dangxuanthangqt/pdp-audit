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

// evon overlay.md "Panel trượt": translate only, 500 ms in / 350 ms out on the sheet curve, the light scrim on the same beat.
// Radix Presence waits for keyframes (not transitions) before unmounting, so both directions are @keyframes (app/globals.css).
// Class strings stay literal so Tailwind can see them.
const SCRIM_MOTION =
  'bg-foreground/15 data-[state=open]:animate-[fade-in_500ms_cubic-bezier(0.32,0.72,0,1)] data-[state=closed]:animate-[scrim-fade-out_350ms_cubic-bezier(0.32,0.72,0,1)]';
const PANEL_MOTION =
  'data-[state=open]:animate-[drawer-slide-in_500ms_cubic-bezier(0.32,0.72,0,1)] data-[state=closed]:animate-[drawer-slide-out_350ms_cubic-bezier(0.32,0.72,0,1)]';

/** Right-hand side sheet. Focus is trapped while open, Esc / scrim / close button dismiss, focus returns to the trigger. */
export function Drawer({ open, onOpenChange, title, description, children }: DrawerProps) {
  const restoreFocus = useRestoreFocus();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogOverlay className={SCRIM_MOTION} />
        <DialogPrimitive.Content
          {...restoreFocus}
          onInteractOutside={keepModalOpenForToasts}
          {...(description ? {} : { 'aria-describedby': undefined })}
          className={`fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-border bg-surface text-foreground shadow-modal outline-hidden sm:w-[28rem] ${PANEL_MOTION}`}
        >
          <header className="flex items-start justify-between gap-4 border-b border-border px-6 pt-5 pb-4">
            <div className="min-w-0">
              <DialogTitle className="text-lg font-semibold text-heading">{title}</DialogTitle>
              {description ? (
                <DialogDescription className="mt-1 text-sm text-pretty text-muted-foreground">{description}</DialogDescription>
              ) : null}
            </div>
            <DialogCloseButton className="-mt-2 -mr-3" />
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
