// Job `odoo-load` (decision W1; Python cli cmd_odoo). With an upload: guard the archive again, validate the whole
// workbook, record the verdict in `odoo_imports`, load it. Without: load the current export when it is new (or
// `force`). WORKER ONLY: a workbook is unpacked in memory, one file at a time. A bad file ends the job `failed` with a
// message safe to show (XlsxArchiveRejected, OdooFileUnreadable and column errors are caught, never re-thrown raw).
//
// Both branches record the values of the Odoo taxonomy fields (lib/odoo-values, plan 261201-1055 phase 07) and add
// `unknownValues` (≤ 50 `{field, value, products}`: first seen by this job, no rule names them) and
// `unknownValuesTotal` as data; the UI builds the sentence. A blocked rule set or a failed recording adds a warning.

import { defaultJobDeps, type JobDeps } from '@/lib/jobs/job-deps';
import { workerPayload } from '@/lib/jobs/job-types';
import { jobNotifier } from '@/lib/jobs/progress';
import { createOdooValuesRecorder, type OdooValuesReport } from '@/lib/odoo-values/record-unknown-odoo-values';
import { importOdooUpload } from '@/lib/scan/odoo-imports';
import { odooSummary } from '@/lib/scan/odoo-load';
import { ensureOdooLoaded, isOdooProblem } from '@/lib/scan/odoo-sources';
import type { Handler } from '../handler-registry';

const valueFields = (v: OdooValuesReport) => ({ unknownValues: v.unknownValues, unknownValuesTotal: v.unknownValuesTotal });

export const makeOdooLoadJob = (deps: JobDeps = defaultJobDeps): Handler => async (ctx) => {
  const p = workerPayload('odoo-load', ctx.job.payload);
  const notify = jobNotifier(ctx);
  const h = ctx.handle;
  const values = createOdooValuesRecorder({ rules: deps.loadRules });
  if (p.upload) {
    const res = await importOdooUpload(h, p.upload, notify, values.hook);
    const v = values.report();
    return {
      message: `Odoo export ${p.upload.originalName} loaded: ${res.load.products} products (${res.validation.activeOnlineCount} active on the Online Store)`,
      import_id: res.importId, source: res.load.source, products: res.load.products, warnings: [...res.validation.warnings, ...v.warnings],
      summary: odooSummary(h), ...valueFields(v),
    };
  }
  let load;
  try {
    load = await ensureOdooLoaded(h, { force: p.force, progress: notify, dropDir: deps.odooDropDir, recordValues: values.hook });
  } catch (e) {
    if (isOdooProblem(e)) throw new Error(`ODOO PROBLEM: ${e.message}`, { cause: e });
    throw e;
  }
  const what = load === null ? 'No Odoo export file found; the loaded data is kept'
    : `Source: ${load.source} (file date ${load.source_date})${load.reloaded ? '' : ' – already loaded'}`;
  const v = values.report();
  return { message: what, load, summary: odooSummary(h), ...valueFields(v), ...(v.warnings.length ? { warnings: v.warnings } : {}) };
};
