'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogCloseButton, DialogDescription, DialogOverlay, DialogPrimitive, DialogTitle, useRestoreFocus } from '@/components/ui/dialog';
import { dialogTitleClasses } from '@/components/ui/dialog-classes';
import { Skeleton } from '@/components/ui/skeleton';
import { keepModalOpenForToasts } from '@/components/ui/toast';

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
  const t = useTranslations('common.lightbox');
  const restoreFocus = useRestoreFocus();
  // The full-size image takes a moment: show its placeholder until this src has loaded (loading.md, khung chờ).
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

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
        <DialogOverlay className="bg-foreground/60" />
        {/* evon:ui-ux modal frame (overlay.md): surface, hairline, modal shadow, opens with opacity + scale 95 -> 100. */}
        <DialogPrimitive.Content
          onKeyDown={onKeyDown}
          {...restoreFocus}
          onInteractOutside={keepModalOpenForToasts}
          className="fixed inset-4 z-50 flex animate-[dialog-in_var(--motion-base)_var(--motion-ease)] flex-col gap-3 rounded-card border border-border bg-surface p-4 text-foreground shadow-modal sm:inset-8"
        >
          <header className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <DialogTitle className={dialogTitleClasses}>{t('title')}</DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground wrap-anywhere">{current?.caption ?? current?.alt}</DialogDescription>
            </div>
            <DialogCloseButton />
          </header>
          <div aria-busy={current ? loadedSrc !== current.src : undefined} className="relative min-h-0 flex-1 overflow-hidden rounded-xl bg-background">
            {current && loadedSrc !== current.src ? <Skeleton className="absolute inset-0 rounded-xl" /> : null}
            {current ? (
              <Image key={current.src} src={current.src} alt={current.alt} fill sizes="100vw" className="object-contain" onLoad={() => setLoadedSrc(current.src)} onError={() => setLoadedSrc(current.src)} />
            ) : null}
          </div>
          <footer className="flex items-center justify-center gap-4">
            <Button variant="secondary" size="icon" aria-label={t('previous')} disabled={index === 0} onClick={() => index !== null && go(index - 1)}>
              <ChevronLeft aria-hidden="true" />
            </Button>
            <p role="status" aria-atomic="true" className="min-w-16 text-center text-sm font-medium tabular-nums text-foreground">
              {index !== null ? index + 1 : 0} / {images.length}
            </p>
            <Button variant="secondary" size="icon" aria-label={t('next')} disabled={index === last} onClick={() => index !== null && go(index + 1)}>
              <ChevronRight aria-hidden="true" />
            </Button>
          </footer>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
