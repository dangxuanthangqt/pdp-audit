'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import Image from 'next/image';
import type { KeyboardEvent } from 'react';
import { keepModalOpenForToasts } from '@/components/ui/toast';
import { Dialog, DialogCloseButton, DialogDescription, DialogOverlay, DialogPrimitive, DialogTitle, useRestoreFocus } from '@/components/ui/dialog';

export interface LightboxImage {
  src: string;
  /** Required description for screen readers (describe the image, not "image of"). */
  alt: string;
  caption?: string;
}

interface ImageLightboxProps {
  images: readonly LightboxImage[];
  /** Index of the open image, or null when closed. */
  index: number | null;
  onIndexChange: (index: number | null) => void;
}

/** Full-size image viewer. Esc closes, Left/Right/Home/End navigate, focus is trapped and returned to the trigger. */
export function ImageLightbox({ images, index, onIndexChange }: ImageLightboxProps) {
  const open = index !== null && images[index] !== undefined;
  const current = open ? images[index] : undefined;
  const last = images.length - 1;
  const restoreFocus = useRestoreFocus();

  function go(next: number) {
    onIndexChange(Math.min(Math.max(next, 0), last));
  }

  function onKeyDown(event: KeyboardEvent) {
    if (index === null) return;
    const keys: Record<string, number> = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: last };
    const target = keys[event.key];
    if (target === undefined) return;
    event.preventDefault();
    go(target);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onIndexChange(null)}>
      <DialogPrimitive.Portal>
        <DialogOverlay className="bg-scrim/80" />
        <DialogPrimitive.Content
          onKeyDown={onKeyDown}
          {...restoreFocus}
          onInteractOutside={keepModalOpenForToasts}
          className="fixed inset-4 z-50 flex flex-col gap-3 rounded-card border border-border-strong bg-card p-4 text-card-foreground shadow-lg sm:inset-8"
        >
          <header className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <DialogTitle className="font-heading text-base font-semibold text-foreground">Xem ảnh</DialogTitle>
              <DialogDescription className="text-sm text-foreground-muted wrap-anywhere">
                {current?.caption ?? current?.alt}
              </DialogDescription>
            </div>
            <DialogCloseButton />
          </header>
          <div className="relative min-h-0 flex-1 bg-muted">
            {current ? <Image key={current.src} src={current.src} alt={current.alt} fill sizes="100vw" className="object-contain" /> : null}
          </div>
          <footer className="flex items-center justify-center gap-4">
            <button
              type="button"
              aria-label="Ảnh trước"
              disabled={index === 0}
              onClick={() => index !== null && go(index - 1)}
              className="inline-flex size-11 items-center justify-center rounded-button border border-border-strong text-foreground hover:bg-muted disabled:opacity-40"
            >
              <ChevronLeft aria-hidden="true" />
            </button>
            <p role="status" aria-atomic="true" className="min-w-16 text-center text-sm font-semibold tabular-nums text-foreground">
              {index !== null ? index + 1 : 0} / {images.length}
            </p>
            <button
              type="button"
              aria-label="Ảnh sau"
              disabled={index === last}
              onClick={() => index !== null && go(index + 1)}
              className="inline-flex size-11 items-center justify-center rounded-button border border-border-strong text-foreground hover:bg-muted disabled:opacity-40"
            >
              <ChevronRight aria-hidden="true" />
            </button>
          </footer>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
