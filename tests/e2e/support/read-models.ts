// The app's own read models, computed in the spec process on the run's database: the oracle a page is compared with
// (a page must show what its read model says, so a spec never re-implements a rule).

import type { APIRequestContext } from '@playwright/test';
import { closeDb, openDatabase, setProcessDbHandle } from '@/lib/db/client';
import { dashboard } from '@/lib/views/dashboard';
import type { CollectionView, Dashboard } from '@/lib/views/types';
import { runInfo } from './run-info';

export async function dashboardReadModel(): Promise<Dashboard> {
  const h = openDatabase(runInfo().dbFile, { migrate: false });
  // The rules of the data status come from the process database (loadAllRules): this run's, never ./data of the checkout.
  setProcessDbHandle(h);
  try {
    return await dashboard(h, { showAll: false });
  } finally {
    closeDb(); // closes h and clears the process slot: no later call can fall back to ./data
  }
}

/** GET /api/collections/<handle>: the read model the collection page renders, through the app itself. */
export async function collectionReadModel(request: APIRequestContext, handle: string, query = ''): Promise<CollectionView> {
  const r = await request.get(`/api/collections/${encodeURIComponent(handle)}${query ? `?${query}` : ''}`);
  if (!r.ok()) throw new Error(`GET /api/collections/${handle} answered ${r.status()}`);
  return (await r.json()) as CollectionView;
}
