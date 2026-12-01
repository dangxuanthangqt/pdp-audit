'use client';

import { CheckCircle2, Undo2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { AutosaveNote } from '@/components/features/shared/autosave-note';
import { ConfirmDialog } from '@/components/features/shared/confirm-dialog';
import { useErrorText } from '@/components/features/shared/use-error-text';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import type { ProductView } from '@/lib/views/types';
import { useListing } from './listing-context';

/** Done / Undo. Done is reversible (Undo, and a change on the site reopens it), so it runs without a confirmation. */
export function ProductDoneCell({ product }: { product: ProductView }) {
  const t = useTranslations('listing.done');
  const errorText = useErrorText();
  const listing = useListing();
  const { toast } = useToast();
  const [pending, setPending] = useState(false);
  const [undoOpen, setUndoOpen] = useState(false);

  async function done() {
    setPending(true);
    try {
      await listing.markDone(product);
      toast({ title: t('marked', { title: product.title }), variant: 'success' });
    } catch (error) {
      toast({ title: t('markFailed'), description: errorText(error), variant: 'error' });
    } finally {
      setPending(false);
    }
  }

  if (product.done) {
    return (
      <>
        <Button size="sm" variant="secondary" onClick={() => setUndoOpen(true)}>
          <Undo2 aria-hidden="true" />
          {t('undo')}
        </Button>
        <ConfirmDialog
          open={undoOpen}
          onOpenChange={setUndoOpen}
          title={t('undoTitle')}
          description={t('undoDescription', { title: product.title })}
          confirmLabel={t('undo')}
          onConfirm={async () => {
            await listing.undoDone(product);
            toast({ title: t('undone'), variant: 'success' });
          }}
        />
      </>
    );
  }
  return (
    <Button size="sm" variant="secondary" loading={pending} onClick={() => void done()}>
      {pending ? null : <CheckCircle2 aria-hidden="true" />}
      {t('button')}
    </Button>
  );
}

/** Sign-off note: edited in place on a Done product, typed before pressing Done otherwise (the draft survives scrolling). */
export function ProductDoneNoteCell({ product }: { product: ProductView }) {
  const t = useTranslations('listing.done');
  const listing = useListing();
  if (product.done) {
    return <AutosaveNote value={product.done.note ?? ''} label={t('noteLabel', { title: product.title })} onSave={(text) => listing.saveDoneNote(product, text)} />;
  }
  return (
    <Input
      aria-label={t('draftLabel', { title: product.title })}
      placeholder={t('notePlaceholder')}
      value={listing.doneDraft(product.handle)}
      onChange={(e) => listing.setDoneDraft(product.handle, e.target.value)}
    />
  );
}
