import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { z } from 'zod';
import { ImageFeedback } from '@/components/features/image-check/image-feedback';
import type { ImageCheckLine } from '@/components/features/image-check/image-feedback-item';
import { CheckDetails } from '@/components/features/listing/check-details';
import { Panel } from '@/components/features/shared/panel';
import { StatusBadge } from '@/components/status/status-badge';
import { PENDING } from '@/lib/checks/model';
import { IMAGE_ITEM } from '@/lib/domain/check-items';
import { IMAGE_CHECK_LABELS } from '@/lib/views/image-row';
import type { ProductDetail } from '@/lib/views/types';

interface ImageCheckSlotProps {
  product: ProductDetail;
  /** Anything else for this panel, shown under the Đúng/Sai controls. */
  children?: ReactNode;
}

const StoredChecks = z.record(z.string(), z.object({ status: z.string(), reason: z.string().optional().catch(undefined) })).catch({});

/** The six AI verdicts of the stored image check, in Python's order, with the key the feedback API needs. */
function imageCheckLines(detail: Record<string, unknown>): ImageCheckLine[] {
  const stored = StoredChecks.parse(detail.checks);
  return Object.entries(IMAGE_CHECK_LABELS).flatMap(([key, label]) => {
    const c = stored[key];
    return c ? [{ key, label, status: c.status, reason: c.reason ?? '' }] : [];
  });
}

/**
 * "Đúng/Sai ảnh": the image-vs-description result of this product (the `image_desc` row of the read model) and the
 * reviewer's Đúng/Sai on each of its six AI checks. A Pending row says in the UI language why: never checked (`none`) or
 * images / text changed since the last check (`stale`); the English reason with the `/check-images` command stays in the
 * check table. Without a row the product simply has no image check yet.
 */
export function ImageCheckSlot({ product, children }: ImageCheckSlotProps) {
  const t = useTranslations('productDetail.imageCheck');
  const row = product.rows.find((r) => r.item === IMAGE_ITEM);
  return (
    <Panel title={t('title')} id="image-check-slot">
      {row ? (
        <div className="flex flex-col items-start gap-2">
          <StatusBadge status={row.status} />
          {row.status === PENDING ? (
            <p className="text-sm">{t(row.detail.stale === true ? 'stale' : 'none')}</p>
          ) : row.reason ? (
            <p lang="en" className="text-sm">{row.reason}</p>
          ) : null}
          <CheckDetails row={row} />
          <ImageFeedback handle={product.handle} checks={imageCheckLines(row.detail)} />
        </div>
      ) : (
        <p className="text-sm text-foreground">{t('none')}</p>
      )}
      {children}
    </Panel>
  );
}
