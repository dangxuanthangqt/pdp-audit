'use client';

import { useMemo } from 'react';
import { ListingProvider } from '@/components/features/listing/listing-context';
import { ProductDoneCell, ProductDoneNoteCell, ProductStatusCell } from '@/components/features/listing/product-header-cells';
import { useListingState } from '@/components/features/listing/use-listing-state';
import { Panel } from '@/components/features/shared/panel';
import type { ProductDetail } from '@/lib/views/types';
import { ProductChecksTable } from './product-checks-table';

/**
 * The interactive part of the product page: Done / Undo with its note and every check with its review. It reuses the
 * listing's cells and state, so a review saved here behaves exactly as in a collection (same API, same pending states).
 */
export function ProductWorkArea({ product }: { product: ProductDetail }) {
  const products = useMemo(() => [product], [product]);
  const state = useListingState(products, true);
  return (
    <ListingProvider value={state.actions}>
      <Panel title="Done" id="product-done">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-start">
          <ProductStatusCell product={product} />
          <ProductDoneCell product={product} />
          <ProductDoneNoteCell product={product} />
        </div>
      </Panel>
      <ProductChecksTable product={product} />
    </ListingProvider>
  );
}
