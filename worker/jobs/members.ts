// Job `members`: the product list of ONE collection, nothing else. The grid comes from Constructor (the site's search
// service), the product data from the catalog the "refresh site products" job stored, so no lovepop.com request is made,
// no product page is opened, no check runs and the collection does not count as scanned. It lets a collection page show
// its products before the first scan. A product on the grid that is not in the catalog yet is left out and reported.

import { count } from 'drizzle-orm';
import { products } from '@/lib/db/schema/catalog';
import { defaultJobDeps, type JobDeps } from '@/lib/jobs/job-deps';
import { workerPayload } from '@/lib/jobs/job-types';
import { jobNotifier } from '@/lib/jobs/progress';
import { membersOffline } from '@/lib/scan/members-offline';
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
  const summary = await membersOffline(h, sf, p.handle, p.gridId, notify, { markScanned: false });
  const missing = summary.htmlErrors.length;
  return {
    message: `Collection '${p.handle}': ${summary.products} products listed${missing ? `; ${missing} not in the site products yet` : ''}`,
    summary, storefront_requests: sf.client.requestCount,
  };
};
