import { getDbHandle } from '@/lib/db/client';
import { isValidHandle } from '@/lib/fetch/storefront';
import { collectionView } from '@/lib/views/collection-view';
import { guarded, notFound, ok, type Loaded } from '@/components/features/shared/load-result';
import type { CollectionView, Filters } from '@/lib/views/types';

/**
 * `views.collection_view(handle, filters)`. A collection that was never scanned is a normal view with `scanned: false`
 * (the page offers the first scan); only a malformed handle is `not_found`.
 */
export async function loadCollection(handle: string, filters: Filters): Promise<Loaded<CollectionView>> {
  if (!isValidHandle(handle)) return notFound();
  return guarded(() => ok(collectionView(getDbHandle(), handle, filters)));
}
