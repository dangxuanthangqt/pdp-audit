import { getDbHandle } from '@/lib/db/client';
import { isValidHandle } from '@/lib/fetch/storefront';
import { collectionView } from '@/lib/views/collection-view';
import { ruleLinksOfRows } from '@/components/features/rules-edit/rule-links/load-rule-links';
import type { WithRuleLinks } from '@/lib/rules/locate/rule-links-for-rows';
import { guarded, notFound, ok, type Loaded } from '@/components/features/shared/load-result';
import type { CollectionView, Filters } from '@/lib/views/types';

/**
 * `views.collection_view(handle, filters)`. A collection that was never scanned is a normal view with `scanned: false`
 * (the page offers the first scan); only a malformed handle is `not_found`. `ruleLinks`: where to edit the rule behind each
 * FAIL / MANUAL / NO_REFERENCE row of the listed products.
 */
export async function loadCollection(handle: string, filters: Filters): Promise<Loaded<WithRuleLinks<CollectionView>>> {
  if (!isValidHandle(handle)) return notFound();
  return guarded(() => {
    const view = collectionView(getDbHandle(), handle, filters);
    const rows = view.products.flatMap((p) => p.rows.map((r) => ({ configuration: p.configuration, item: r.item, status: r.status })));
    return ok({ ...view, ruleLinks: ruleLinksOfRows(rows) });
  });
}
