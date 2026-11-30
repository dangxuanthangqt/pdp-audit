'use client';

import type { ProductView } from '@/lib/views/types';
import { ProductDoneCell, ProductDoneNoteCell, ProductMetaCell, ProductStatusCell, ProductTitleCell, ThumbsCell } from './product-header-cells';

/** A product's header: thumbnails, title and facts, worst result with Done state, and the Done controls, across the whole row. */
export function ProductHeaderRow({ product }: { product: ProductView }) {
  return (
    <div className="flex flex-wrap items-start gap-x-6 gap-y-3 py-1">
      <div className="w-28 shrink-0">
        <ThumbsCell product={product} />
      </div>
      <div className="flex min-w-64 flex-1 flex-col gap-2">
        <ProductTitleCell product={product} />
        <ProductMetaCell product={product} />
      </div>
      <div className="w-60 shrink-0">
        <ProductStatusCell product={product} />
      </div>
      <div className="flex w-56 shrink-0 flex-col gap-2">
        <ProductDoneCell product={product} />
        <ProductDoneNoteCell product={product} />
      </div>
    </div>
  );
}
