'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { ListingProvider } from '@/components/features/listing/listing-context';
import { ProductDoneCell, ProductDoneNoteCell } from '@/components/features/listing/product-done-cells';
import { richBold } from '@/components/ui/rich-bold';
import { ProductStatusCell } from '@/components/features/listing/product-header-cells';
import { useListingState } from '@/components/features/listing/use-listing-state';
import { RuleLinksProvider } from '@/components/features/rules-edit/rule-links/rule-links-context';
import { Panel } from '@/components/features/shared/panel';
import type { WithRuleLinks } from '@/lib/rules/locate/rule-links-for-rows';
import type { ProductDetail } from '@/lib/views/types';
import { ProductChecksTable } from './product-checks-table';

/**
 * The interactive part of the product page: Done / Undo with its note and every check with its review. It reuses the
 * listing's cells and state, so a review saved here behaves exactly as in a collection (same API, same pending states).
 */
export function ProductWorkArea({ product }: { product: WithRuleLinks<ProductDetail> }) {
  const products = useMemo(() => [product], [product]);
  const t = useTranslations('productDetail');
  const state = useListingState(products, true);
  return (
    <ListingProvider value={state.actions}>
      <Panel title={t('done')} id="product-done">
        {/* One row from sm: status · Done · note (the note takes the rest); stacked on phones. */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="shrink-0 sm:max-w-[40%]">
            <ProductStatusCell product={product} />
          </div>
          <div className="shrink-0 [&>button]:w-full sm:[&>button]:w-auto">
            <ProductDoneCell product={product} />
          </div>
          <div className="min-w-0 flex-1">
            <ProductDoneNoteCell product={product} />
          </div>
        </div>
        <p className="max-w-[72ch] text-sm text-pretty text-muted-foreground">{t.rich('doneExplain', { b: richBold })}</p>
      </Panel>
      <RuleLinksProvider value={product.ruleLinks}>
        <ProductChecksTable product={product} />
      </RuleLinksProvider>
    </ListingProvider>
  );
}
