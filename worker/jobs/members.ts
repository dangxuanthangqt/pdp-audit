// Job `members`: the product list of ONE collection, nothing else. The grid comes from Constructor (the site's search
// service), the product data from the catalog the "refresh site products" job stored, so no product page is opened, no
// check runs and the collection does not count as scanned. It lets a collection page show its products before the
// first scan. A product on the grid that is not in the catalog yet is left out and reported.
//
// Constructor knows a collection by its own id, which is not always the handle (e.g. handle `thanksgiving`, id
// `thanksgiving-cards`). The id is the stored one or the one given; with neither, the handle is tried first (no
// lovepop.com request) and only when Constructor does not know it is the id read from the collection page (one request).

import { count, eq } from 'drizzle-orm';
import { collections, products } from '@/lib/db/schema/catalog';
import { NotFound } from '@/lib/fetch/http-errors';
import { parseCollectionGridConfig } from '@/lib/fetch/html-parse';
import { defaultJobDeps, type JobDeps } from '@/lib/jobs/job-deps';
import { workerPayload } from '@/lib/jobs/job-types';
import { jobNotifier } from '@/lib/jobs/progress';
import { EmptyOfflineGrid, membersOffline } from '@/lib/scan/members-offline';
import type { Handler } from '../handler-registry';

export const makeMembersJob = (deps: JobDeps = defaultJobDeps): Handler => async (ctx) => {
  const p = workerPayload('members', ctx.job.payload);
  const h = ctx.handle;
  const notify = jobNotifier(ctx);
  if ((h.db.select({ n: count() }).from(products).get()?.n ?? 0) === 0) {
    throw new Error('The site products have not been read yet: run "Refresh site products" first.');
  }
  const sf = deps.storefront();
  sf.client.notify = notify;
  notify(`Reading the product list of collection '${p.handle}' …`);
  const known = p.gridId ?? h.db.select({ cid: collections.constructorId }).from(collections).where(eq(collections.handle, p.handle)).get()?.cid ?? null;
  const read = (id: string | null) => membersOffline(h, sf, p.handle, id, notify, { markScanned: false });
  let summary;
  try {
    summary = await read(p.gridId);
  } catch (e) {
    if (known || !(e instanceof NotFound || e instanceof EmptyOfflineGrid)) throw e;
    notify(`Constructor does not know '${p.handle}' by that name: looking for its Constructor id on the collection page …`);
    const id = parseCollectionGridConfig(await sf.collectionPageHtml(p.handle)).constructor_id;
    if (!id) throw new Error(`The collection page of '${p.handle}' has no product grid, so its list cannot be read here.`);
    summary = await read(id);
  }
  const missing = summary.htmlErrors.length;
  return {
    message: `Collection '${p.handle}': ${summary.products} products listed${missing ? `; ${missing} not in the site products yet` : ''}`,
    summary, storefront_requests: sf.client.requestCount,
  };
};
