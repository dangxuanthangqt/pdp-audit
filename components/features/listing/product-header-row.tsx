'use client';

import type { ProductView } from '@/lib/views/types';
import { ProductDoneCell, ProductDoneNoteCell } from './product-done-cells';
import { ProductMetaCell, ProductStatusCell, ProductTitleCell, ThumbsCell } from './product-header-cells';

/** A product's header (fits the 904 px row at 1280 px: 196 + 224 + 208 + 208 + gaps): thumbnails, title and facts, worst result with Done state, and the Done controls, across the whole row. */
export function ProductHeaderRow({ product }: { product: ProductView }) {
  return (
    <div className="flex flex-wrap items-start gap-x-4 gap-y-3 py-2">
      <div className="w-[196px] shrink-0">
        <ThumbsCell product={product} />
      </div>
      <div className="flex min-w-56 flex-1 flex-col gap-2">
        <ProductTitleCell product={product} />
        <ProductMetaCell product={product} />
      </div>
      <div className="w-52 shrink-0">
        <ProductStatusCell product={product} />
      </div>
      <div className="flex w-52 shrink-0 flex-col gap-2">
        <ProductDoneCell product={product} />
        <ProductDoneNoteCell product={product} />
      </div>
    </div>
  );
}
