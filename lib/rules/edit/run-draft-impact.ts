// The work of the `rules-impact` job, apart from the worker: measure an open draft and write the result.
//   skipped   the draft is gone, is not open (discarded, applied), was discarded while running, or its result could not
//             be written for that reason: nothing is written
//   stale     the rules are not at the version the draft was made on (before or after the measurement)
//   failed    `{status:'failed', code}` is written (DRAFT_BLOCKED, DRAFT_CORRUPT, RULES_UNREADABLE, a compile code)
//   done      the summary is written with the version it was measured on
// An unexpected error is not swallowed: it propagates and the job fails (the draft then reads IMPACT_JOB_FAILED).

import type { DbHandle } from '@/lib/db/client';
import { readRulesVersionText } from '../history/write-rule-change-set';
import { ImpactNotPossible, prepareImpactRules } from './draft-impact';
import { doneImpact, recordImpact, type StoredImpact } from './impact-state';
import { loadRulesBase, type EditDeps } from './read-rules-base';
import { RuleDraftError } from './rule-draft-errors';
import { computeRuleImpact } from './rule-impact';
import { getDraft, type RuleDraft } from './rule-drafts-store';

export type ImpactOutcome = 'done' | 'stale' | 'failed' | 'skipped';

export interface ImpactHooks {
  /** Before the first chunk and after every chunk of products; may throw to stop (the worker was stopped, the job lost). */
  progress(done: number, total: number): void;
  /** False once the result is not wanted any more (the draft was discarded). */
  stillWanted(): boolean;
}

class ImpactDropped extends Error {}

function written(h: DbHandle, draftId: number, impact: StoredImpact): ImpactOutcome {
  return recordImpact(h, draftId, impact) ? (impact.status === 'done' ? 'done' : impact.status) : 'skipped';
}

function readDraft(h: DbHandle, id: number): RuleDraft | ImpactOutcome {
  try {
    return getDraft(h, id) ?? 'skipped';
  } catch (err) {
    if (err instanceof RuleDraftError && err.code === 'DRAFT_CORRUPT') return written(h, id, { status: 'failed', code: err.code });
    throw err;
  }
}

export async function runDraftImpact(h: DbHandle, draftId: number, hooks: ImpactHooks, deps: EditDeps = {}): Promise<ImpactOutcome> {
  const draft = readDraft(h, draftId);
  if (typeof draft === 'string') return draft;
  if (draft.status !== 'open') return 'skipped';
  try {
    const base = loadRulesBase(h, deps);
    if (base.version !== draft.baseVersion) return written(h, draftId, { status: 'stale' });
    const { current, candidate } = prepareImpactRules(base, draft.change, deps);
    const summary = await computeRuleImpact(h, candidate, current, {
      onProgress: (done, total) => {
        hooks.progress(done, total);
        if (!hooks.stillWanted()) throw new ImpactDropped();
      },
    });
    if (Number(readRulesVersionText(h)) !== draft.baseVersion) return written(h, draftId, { status: 'stale' });
    return written(h, draftId, doneImpact(draft.baseVersion, summary));
  } catch (err) {
    if (err instanceof ImpactDropped) return 'skipped';
    if (err instanceof RuleDraftError || err instanceof ImpactNotPossible) return written(h, draftId, { status: 'failed', code: err.code });
    throw err;
  }
}

