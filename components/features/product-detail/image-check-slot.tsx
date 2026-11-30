import type { ReactNode } from 'react';
import { CheckDetails } from '@/components/features/listing/check-details';
import { Panel } from '@/components/features/shared/panel';
import { StatusBadge } from '@/components/status/status-badge';
import { IMAGE_ITEM } from '@/lib/domain/check-items';
import type { ProductDetail } from '@/lib/views/types';

interface ImageCheckSlotProps {
  product: ProductDetail;
  /** Phase 09 mounts the Đúng/Sai image-check controls here. */
  children?: ReactNode;
}

/**
 * "Đúng/Sai ảnh": the image-vs-description result of this product (the `image_desc` row of the read model) and the place where
 * phase 09 plugs its review controls. Without a result the product simply has no image check yet.
 */
export function ImageCheckSlot({ product, children }: ImageCheckSlotProps) {
  const row = product.rows.find((r) => r.item === IMAGE_ITEM);
  return (
    <Panel title="Đúng/Sai ảnh" id="image-check-slot">
      {row ? (
        <div className="flex flex-col items-start gap-2">
          <StatusBadge status={row.status} />
          {row.reason ? <p lang="en" className="text-sm">{row.reason}</p> : null}
          <CheckDetails row={row} />
        </div>
      ) : (
        <p className="text-sm text-foreground-body">Sản phẩm này chưa có kết quả kiểm tra ảnh.</p>
      )}
      {children}
    </Panel>
  );
}
