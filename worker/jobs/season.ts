// Job `season` (Python web api_season_refresh): the light season refresh of one occasion. Runs the checks, so it is
// refused while a rule file is invalid; loads a newer Odoo export first. RateLimited fails the job (Python message).

import { assertRulesValid, defaultJobDeps, type JobDeps } from '@/lib/jobs/job-deps';
import { checkRunSummary, seasonMessage } from '@/lib/jobs/job-results';
import { workerPayload } from '@/lib/jobs/job-types';
import { jobNotifier } from '@/lib/jobs/progress';
import { loadSeasonsConfig } from '@/lib/rules/rule-sets';
import { ensureOdooLoaded, isOdooProblem } from '@/lib/scan/odoo-sources';
import { refreshSeason } from '@/lib/season/refresh-season';
import type { Handler } from '../handler-registry';

export const makeSeasonJob = (deps: JobDeps = defaultJobDeps): Handler => async (ctx) => {
  const p = workerPayload('season', ctx.job.payload);
  assertRulesValid(deps);
  const cfg = loadSeasonsConfig();
  if (!Object.hasOwn(cfg.occasions, p.occasion)) throw new Error(`Unknown occasion: ${p.occasion}`);
  const notify = jobNotifier(ctx);
  try {
    await ensureOdooLoaded(ctx.handle, { progress: notify, dropDir: deps.odooDropDir });
  } catch (e) {
    if (isOdooProblem(e)) throw new Error(`ODOO PROBLEM: ${e.message}`, { cause: e });
    throw e;
  }
  const sf = deps.storefront();
  const run = await refreshSeason(ctx.handle, p.occasion, { sf, cfg, progress: notify });
  return {
    message: seasonMessage(run), occasion: run.occasion, collections: run.collections, refreshed: run.refreshed,
    errors: run.errors, gone: run.gone, part_b: run.partB, pdp_fetched: run.pdpFetched,
    check: run.check ? checkRunSummary(run.check) : null, storefront_requests: sf.client.requestCount,
  };
};
