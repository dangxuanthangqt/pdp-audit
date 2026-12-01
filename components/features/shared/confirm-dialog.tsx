'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogDescription, DialogOverlay, DialogPrimitive, DialogTitle, useRestoreFocus } from '@/components/ui/dialog';
import {
  dialogDescriptionClasses,
  dialogFooterClasses,
  dialogPanelClasses,
  dialogPositionClasses,
  dialogTitleClasses,
} from '@/components/ui/dialog-classes';
import { cn } from '@/lib/ui/cn';
import { keepModalOpenForToasts, useToast } from '@/components/ui/toast';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  /** Reject with an Error to keep the dialog open and show the message in a toast. */
  onConfirm: () => Promise<void>;
}

/** Confirmation before a bulk or hard-to-notice action. Pending state on the confirm button; failure keeps the dialog open. */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, onConfirm }: ConfirmDialogProps) {
  const { toast } = useToast();
  const [pending, setPending] = useState(false);
  const restoreFocus = useRestoreFocus();

  async function confirm() {
    setPending(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (error) {
      toast({ title: `Không thực hiện được: ${confirmLabel}`, description: error instanceof Error ? error.message : undefined, variant: 'error' });
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogPrimitive.Portal>
        <DialogOverlay />
        <DialogPrimitive.Content
          {...restoreFocus}
          onInteractOutside={keepModalOpenForToasts}
          // The modal box approved at gate D9 (dialog-classes.ts): one frame for every modal. Footer stacks under sm.
          className={cn(dialogPanelClasses, dialogPositionClasses)}
        >
          <DialogTitle className={dialogTitleClasses}>{title}</DialogTitle>
          <DialogDescription className={dialogDescriptionClasses}>{description}</DialogDescription>
          <div className={dialogFooterClasses}>
            <DialogClose asChild>
              <Button variant="secondary" disabled={pending}>
                Hủy
              </Button>
            </DialogClose>
            <Button loading={pending} onClick={() => void confirm()}>
              {confirmLabel}
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
