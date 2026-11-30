'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogDescription, DialogOverlay, DialogPrimitive, DialogTitle, useRestoreFocus } from '@/components/ui/dialog';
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
          className="fixed top-1/2 left-1/2 z-50 flex w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-card border border-border-strong bg-card p-6 shadow-lg"
        >
          <DialogTitle className="font-heading text-lg font-semibold text-foreground">{title}</DialogTitle>
          <DialogDescription className="text-sm text-foreground-body">{description}</DialogDescription>
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="ghost" disabled={pending}>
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
