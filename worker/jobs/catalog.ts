// Job `catalog` (Python web api_catalog_refresh + cli cmd_collections / cmd_catalog): the collection list and the
// home-page links, then the catalog index (every product, storefront JSON only). One storefront for the job.
// An Odoo problem never blocks the catalog refresh: it is reported in the result, like Python's "ODOO PROBLEM".

import { workerPayload } from '@/lib/jobs/job-types';
import { defaultJobDeps, type JobDeps } from '@/lib/jobs/job-deps';
import { jobNotifier } from '@/lib/jobs/progress';
import { countNotInOdoo, refreshCatalog, refreshCollections } from '@/lib/scan/catalog';
import { ensureOdooLoaded, isOdooProblem } from '@/lib/scan/odoo-sources';
import type { Handler } from '../handler-registry';

export const makeCatalogJob = (deps: JobDeps = defaultJobDeps): Handler => async (ctx) => {
  const payload = workerPayload('catalog', ctx.job.payload);
  const notify = jobNotifier(ctx);
  const sf = deps.storefront();
  sf.client.notify = notify;
  notify('Refreshing the collection list …');
  const collections = await refreshCollections(ctx.handle, sf);
  if (payload.collectionsOnly) {
    return { message: `Collections on the site: ${collections}`, collections, storefront_requests: sf.client.requestCount };
  }
  notify('Refreshing the catalog index (all products, JSON only) …');
  const res = await refreshCatalog(ctx.handle, sf, notify);
  let odooProblem: string | null = null;
  try {
    await ensureOdooLoaded(ctx.handle, { progress: notify, dropDir: deps.odooDropDir });
  } catch (e) {
    if (!isOdooProblem(e)) throw e;
    odooProblem = e.message;
  }
  return {
    message: `Catalog index: ${res.products} products${odooProblem ? `; ODOO PROBLEM: ${odooProblem}` : ''}`,
    collections, products: res.products, refreshed_at: res.refreshed_at, skipped: res.skipped,
    not_in_odoo: odooProblem ? null : countNotInOdoo(ctx.handle, res.refreshed_at), odoo_problem: odooProblem,
    storefront_requests: sf.client.requestCount,
  };
};
