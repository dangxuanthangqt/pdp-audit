// Job `rules-impact` (rule editing plan, phase 03): how many of the checked products would change if an open rules draft
// were applied. Payload `{draftId}`, queued by the draft routes only. WORKER ONLY: it runs the real checkers twice over
// every product with results (tens of seconds on the real catalog), so no request does it; it gives the event loop a
// turn between steps, so the worker's heartbeat, lock refresh and shutdown keep running. It reads, never writes check
// results; the answer goes into `rule_drafts.impact_json` (lib/rules/edit/run-draft-impact.ts), the job's own result is
// just the outcome. A discarded draft cancels the job; the result of one discarded while running is dropped.

import { workerPayload } from '@/lib/jobs/job-types';
import { JobStopped } from '@/lib/jobs/progress';
import { isDraftOpen } from '@/lib/rules/edit/impact-state';
import type { EditDeps } from '@/lib/rules/edit/read-rules-base';
import { runDraftImpact } from '@/lib/rules/edit/run-draft-impact';
import type { Handler } from '../handler-registry';

export const makeRulesImpactJob = (deps: EditDeps = {}): Handler => async (ctx) => {
  const { draftId } = workerPayload('rules-impact', ctx.job.payload);
  const outcome = await runDraftImpact(
    ctx.handle,
    draftId,
    {
      progress: (done, total) => {
        if (ctx.signal.aborted) throw new JobStopped();
        ctx.progress(done, total);
      },
      stillWanted: () => isDraftOpen(ctx.handle, draftId),
    },
    deps,
  );
  return { outcome };
};
