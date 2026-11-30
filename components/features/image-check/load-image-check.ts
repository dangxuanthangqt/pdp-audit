import { getDbHandle } from '@/lib/db/client';
import { feedbackAccuracy, type AccuracyRow } from '@/lib/image-check/feedback';
import { dashboard } from '@/lib/views/dashboard';
import { guarded, ok, type Loaded } from '@/components/features/shared/load-result';

export interface ImageCheckCollection {
  handle: string;
  title: string;
  products: number;
}

export interface ImageCheckPageData {
  /** Scanned collections only: an unscanned one has no products to prepare. */
  collections: ImageCheckCollection[];
  /** `?collection=` when it names one of them, else the first. */
  initial: string | null;
  accuracy: AccuracyRow[];
}

/**
 * Data of /image-check: the scanned collections (every published one, not only those linked from the home page) and the
 * Đúng/Sai accuracy per prompt version. Progress and the batch folder are read by the page's client code, per collection.
 */
export async function loadImageCheck(requested: string | undefined): Promise<Loaded<ImageCheckPageData>> {
  return guarded(async () => {
    const h = getDbHandle();
    const d = await dashboard(h, { showAll: true });
    const collections = d.collections.filter((c) => c.scanned && (c.products ?? 0) > 0).map((c) => ({ handle: c.handle, title: c.title, products: c.products ?? 0 }));
    const initial = collections.find((c) => c.handle === requested)?.handle ?? collections[0]?.handle ?? null;
    return ok({ collections, initial, accuracy: feedbackAccuracy(h) });
  });
}
