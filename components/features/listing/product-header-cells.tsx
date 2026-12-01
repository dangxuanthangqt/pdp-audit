'use client';

import { CheckCircle2, ChevronRight, ExternalLink, History, Undo2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { AutosaveNote } from '@/components/features/shared/autosave-note';
import { ConfirmDialog } from '@/components/features/shared/confirm-dialog';
import { formatDay, formatTimestamp } from '@/components/features/shared/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { StatusBadge } from '@/components/status/status-badge';
import { cn } from '@/lib/ui/cn';
import type { ProductView } from '@/lib/views/types';
import { IN_ROW_HOVER, SUMMARY, SUMMARY_CHEVRON } from './check-details';
import { useListing } from './listing-context';

const WORST_BORDER: Record<string, string> = {
  FAIL: 'border-status-fail',
  MANUAL: 'border-status-manual',
  NO_REFERENCE: 'border-status-noref',
  PENDING: 'border-status-pending',
  PASS: 'border-status-pass',
  SKIPPED: 'border-status-skipped',
};
const THUMB_COUNT = 5;

/** Title (link to the product page) with a left bar in the colour of the worst result; the badge beside it says the same in words. */
export function ProductTitleCell({ product }: { product: ProductView }) {
  return (
    <div className={cn('flex flex-col gap-1 border-l-4 pl-2', WORST_BORDER[product.worst] ?? 'border-border', product.done && 'opacity-70')}>
      <Link href={`/products/${encodeURIComponent(product.handle)}`} className="inline-block py-0.5 font-heading text-sm font-semibold text-pretty wrap-anywhere text-foreground underline-offset-2 hover:underline">
        {product.title}
      </Link>
      <a href={product.url} target="_blank" rel="noopener noreferrer" className={cn('-mx-1 inline-flex min-h-6 w-fit items-center gap-1 rounded-button px-1 text-xs text-muted-foreground hover:text-foreground', IN_ROW_HOVER)}>
        Mở trang trên lovepop.com
        <ExternalLink aria-hidden="true" className="size-3" />
        <span className="sr-only">(tab mới)</span>
      </a>
    </div>
  );
}

/** Up to five thumbnails; each is a button that opens the full-size viewer at that image. */
export function ThumbsCell({ product }: { product: ProductView }) {
  const listing = useListing();
  if (!product.thumbs.length) return <span className="text-xs text-foreground-muted">Chưa có ảnh</span>;
  return (
    <div className="flex flex-nowrap gap-1">
      {product.thumbs.slice(0, THUMB_COUNT).map((src, i) => (
        <button
          key={src}
          type="button"
          onClick={() => listing.openImage(product, i)}
          aria-label={`Xem ảnh ${i + 1} của ${product.title}`}
          className="relative size-9 shrink-0 overflow-hidden rounded-control border border-border transition-[filter] hover:brightness-95"
        >
          {/* unoptimized: `thumbs` already asks the Shopify CDN for a 240 px rendition; a srcset of every device width would add ~3 KB of HTML per thumbnail */}
          <Image src={src} alt="" fill unoptimized className="object-cover" />
        </button>
      ))}
    </div>
  );
}

/** Local pills share the StatusBadge recipe (M7: pill, weight 500, hairline ring), each keeping its own colour. */
export const PILL = 'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-foreground/5 ring-inset';

/** SKU · configuration · license · price · stock · Flash Sale, then the membership note and the description. */
export function ProductMetaCell({ product }: { product: ProductView }) {
  return (
    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
      <p className="wrap-anywhere">
        <span className="num">SKU {product.sku || '–'}</span> · {product.configuration || '–'} · {product.license || '–'}
      </p>
      <p className="flex flex-wrap items-center gap-1.5">
        <span className="num font-semibold text-foreground tabular-nums">{product.price}</span>
        {product.compare_at ? <span className="num line-through">{product.compare_at}</span> : null}
        {product.available ? <span>Còn hàng</span> : <span className={cn(PILL, 'bg-status-manual-bg text-status-manual')}>Hết hàng</span>}
        {product.flash_sale ? <span className={cn(PILL, 'bg-status-pending-bg text-status-pending')}>Flash Sale</span> : null}
        {product.flash_sale === null ? (
          <span className={cn(PILL, 'bg-status-skipped-bg text-status-skipped')} title="Chưa tải trang PDP nên chưa biết nhãn Flash Sale">
            Flash Sale chưa rõ
          </span>
        ) : null}
      </p>
      {product.membership_note ? (
        <p lang="en" className="wrap-anywhere">
          {product.membership_note}
        </p>
      ) : null}
      <details>
        <summary className={cn(SUMMARY, IN_ROW_HOVER)}>
          <ChevronRight aria-hidden="true" className={SUMMARY_CHEVRON} />
          Mô tả{product.cover || product.inside ? ` · Cover: ${product.cover || '–'} · Inside: ${product.inside || '–'}` : ''}
        </summary>
        <p lang="en" role="region" aria-label={`Mô tả của ${product.title}`} tabIndex={0} className="mt-1.5 max-h-40 overflow-auto rounded-lg bg-surface-hover p-2 whitespace-pre-line text-muted-foreground">
          {product.description_text || '(no description)'}
        </p>
      </details>
    </div>
  );
}

/** Worst result in words, plus Done state and, when the site changed after Done, what changed. */
export function ProductStatusCell({ product }: { product: ProductView }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <StatusBadge status={product.worst} />
      {product.done ? (
        <p className="flex items-start gap-1 text-xs text-status-pass">
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span>
            Done lúc {formatTimestamp(product.done.done_at)}
            {product.done.note ? ` · ${product.done.note}` : ''}
          </span>
        </p>
      ) : null}
      {product.reopened ? (
        <p className="flex items-start gap-1 rounded-control bg-status-manual-bg px-2 py-1 text-xs text-status-manual">
          <History aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span>
            Đã đổi từ khi Done ngày {formatDay(product.reopened.done_at)}: <span lang="en">{product.reopened.reopen_diff.join('; ')}</span>
          </span>
        </p>
      ) : null}
    </div>
  );
}

/** Done / Undo. Done is reversible (Undo, and a change on the site reopens it), so it runs without a confirmation. */
export function ProductDoneCell({ product }: { product: ProductView }) {
  const listing = useListing();
  const { toast } = useToast();
  const [pending, setPending] = useState(false);
  const [undoOpen, setUndoOpen] = useState(false);

  async function done() {
    setPending(true);
    try {
      await listing.markDone(product);
      toast({ title: `Đã đánh dấu Done: ${product.title}`, variant: 'success' });
    } catch (error) {
      toast({ title: 'Không đánh dấu Done được', description: error instanceof Error ? error.message : undefined, variant: 'error' });
    } finally {
      setPending(false);
    }
  }

  if (product.done) {
    return (
      <>
        <Button size="sm" variant="secondary" onClick={() => setUndoOpen(true)}>
          <Undo2 aria-hidden="true" />
          Hoàn tác Done
        </Button>
        <ConfirmDialog
          open={undoOpen}
          onOpenChange={setUndoOpen}
          title="Hoàn tác Done?"
          description={`${product.title} sẽ được kiểm tra lại ở lần quét tiếp theo.`}
          confirmLabel="Hoàn tác Done"
          onConfirm={async () => {
            await listing.undoDone(product);
            toast({ title: 'Đã hoàn tác Done', variant: 'success' });
          }}
        />
      </>
    );
  }
  return (
    <Button size="sm" variant="secondary" loading={pending} onClick={() => void done()}>
      {pending ? null : <CheckCircle2 aria-hidden="true" />}
      Done
    </Button>
  );
}

/** Sign-off note: edited in place on a Done product, typed before pressing Done otherwise (the draft survives scrolling). */
export function ProductDoneNoteCell({ product }: { product: ProductView }) {
  const listing = useListing();
  if (product.done) {
    return <AutosaveNote value={product.done.note ?? ''} label={`Ghi chú Done của ${product.title}`} onSave={(text) => listing.saveDoneNote(product, text)} />;
  }
  return (
    <Input
      aria-label={`Ghi chú khi Done cho ${product.title}`}
      placeholder="Ghi chú Done"
      value={listing.doneDraft(product.handle)}
      onChange={(e) => listing.setDoneDraft(product.handle, e.target.value)}
    />
  );
}
