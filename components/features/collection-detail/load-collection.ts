import { isValidHandle } from '@/lib/fetch/storefront';
import { guarded, notFound, unavailable, type Loaded } from '@/components/features/shared/load-result';
import type { CollectionView, Filters } from '@/lib/views/types';

/**
 * `views.collection_view(handle, filters)` as a DTO. Pass A: the read model (phase 06, lib/views/collection-view.ts) does not
 * exist yet, so the state is "unavailable" and the page says so. Pass B replaces the body with a call to it; a collection that
 * was never scanned is a normal `ok` view with `scanned: false`, only a malformed handle is `not_found`.
 */
export async function loadCollection(handle: string, filters: Filters): Promise<Loaded<CollectionView>> {
  void filters;
  if (!isValidHandle(handle)) return notFound();
  return guarded(() => unavailable());
}
