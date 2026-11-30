// Job `check-access` (Python cli cmd_check_access): one request from the tool and one from the system's own HTTP
// client, plus the data ages. The report lines are the job result (the CLI prints them, the Sources page shows them).

import { checkAccessReport } from '@/lib/jobs/check-access';
import { defaultJobDeps, type JobDeps } from '@/lib/jobs/job-deps';
import { workerPayload } from '@/lib/jobs/job-types';
import { jobNotifier } from '@/lib/jobs/progress';
import type { Handler } from '../handler-registry';

export const makeCheckAccessJob = (deps: JobDeps = defaultJobDeps): Handler => async (ctx) => {
  workerPayload('check-access', ctx.job.payload);
  jobNotifier(ctx)('Asking lovepop.com once from the tool and once from the system client …');
  const lines = await checkAccessReport(ctx.handle, deps.access, deps.today());
  const verdict = lines.find((l) => l.includes('HTTP ')) ?? 'no answer';
  return { message: verdict.trim(), lines };
};
