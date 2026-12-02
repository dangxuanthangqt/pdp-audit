'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useReducer, useRef, useState } from 'react';
import { useErrorText } from '@/components/features/shared/use-error-text';
import { formatInteger } from '@/i18n/format-integer';
import { applyFailureOf } from '../review/apply-error-text';
import { ApiError } from '@/components/features/shared/api-client';
import { applyDraft, discardDraft, discardDraftOnLeave, postRulesFile } from '../review/draft-api-client';
import { ImportCheckBody } from './import-check-body';
import { ImportFilePicker } from './import-file-picker';
import { fileReadable, importFileProblem, serverFileProblem } from './import-file-problem';
import { initialFlowState, reduceImportFlow, type FlowPhase } from './import-flow-state';
import { ImportResult } from './import-result';
import { ImportReviewSteps } from './import-review-steps';
import { ImportStepPanel } from './import-step-panel';

type Pill = { text: string; done: boolean };

/**
 * /rules/import, the four steps in one ordered list: choose the file → check it → review the change and its effect →
 * confirm and apply. Nothing is written to the rules before the last step; a step not reached yet is one line (the whole map
 * stays in sight). The file is held in memory (no localStorage) so "Check the file again" sends the same File again.
 */
export function ImportFlow() {
  const t = useTranslations('rulesEdit');
  const errorText = useErrorText();
  const [state, dispatch] = useReducer(reduceImportFlow, initialFlowState);
  const [discarding, setDiscarding] = useState(false);
  const [discardFailed, setDiscardFailed] = useState(false);
  const focusRef = useRef<HTMLParagraphElement>(null);
  const doneFocus = useRef<HTMLDivElement>(null);
  const { phase, file, check } = state;
  const draftId = check?.draftId ?? null;

  // After a CHECK the focus goes to its result line (not after a refused apply: the confirm dialog is open and keeps it);
  // after the apply, to the Done block.
  const was = useRef(phase);
  useEffect(() => {
    const before = was.current;
    was.current = phase;
    if (before === 'checking' && (phase === 'invalid' || phase === 'nothing' || phase === 'review')) focusRef.current?.focus();
    if (phase === 'done') doneFocus.current?.focus();
  }, [phase]);

  // Leaving the page (a link, the tab closing) with a draft that was not applied drops it on the server.
  const latest = useRef({ draftId, phase });
  useEffect(() => {
    latest.current = { draftId, phase };
  });
  useEffect(() => {
    let left = false;
    const leave = () => {
      const { draftId: id, phase: at } = latest.current;
      if (left || id === null || at === 'applying' || at === 'done') return;
      left = true;
      discardDraftOnLeave(id);
    };
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, []);

  /** A draft left behind is dropped on the server (it also cancels its impact job); failing to is harmless (it keeps 20). */
  const dropDraft = (id: number | null) => {
    if (id !== null) void discardDraft(id).catch(() => undefined);
  };

  async function runCheck(target: File) {
    dispatch({ type: 'checkStart' });
    setDiscardFailed(false);
    if (!(await fileReadable(target))) {
      dispatch({ type: 'checkFailed', problem: { code: 'unreadable' } });
      return;
    }
    try {
      dispatch({ type: 'checkDone', result: await postRulesFile(target) });
    } catch (error) {
      dispatch({ type: 'checkFailed', problem: serverFileProblem(error) ?? { text: errorText(error, true) ?? '' } });
    }
  }

  async function apply(reason: string) {
    if (draftId === null) return;
    dispatch({ type: 'applyStart' });
    try {
      const done = await applyDraft(draftId, reason);
      dispatch({ type: 'applyDone', done: { changeSetId: done.changeSetId, units: check?.diff.length ?? 0, backup: done.backup } });
    } catch (error) {
      const failure = applyFailureOf(error);
      dispatch({ type: 'applyFailed', failure: failure.kind === 'other' ? { kind: 'text', text: errorText(error, true) ?? '' } : failure });
    }
  }

  /** The screen goes back to choosing only once the server dropped the draft (or no longer has it); else it stays and says so. */
  async function discard() {
    setDiscarding(true);
    setDiscardFailed(false);
    try {
      if (draftId !== null) await discardDraft(draftId);
      dispatch({ type: 'reset' });
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) dispatch({ type: 'reset' });
      else setDiscardFailed(true);
    } finally {
      setDiscarding(false);
    }
  }

  function recheck() {
    if (!file) return;
    dropDraft(draftId);
    void runCheck(file);
  }

  const sums = state.check ? state.check.diff.length : 0;
  const pending: Pill = { text: t('state.waiting'), done: false };
  const byPhase = (p: FlowPhase) => p === phase;
  const step1: Pill = file ? { text: t('state.fileChosen'), done: true } : { text: t('state.noFile'), done: false };
  const step2: Pill = byPhase('idle') ? pending
    : byPhase('picked') ? { text: t('state.notChecked'), done: false }
    : byPhase('checking') ? { text: t('state.checking'), done: false }
    : byPhase('invalid') ? { text: t('state.errors', { n: check?.blocking.length ?? 0, shown: formatInteger(check?.blocking.length ?? 0) }), done: false }
    : byPhase('nothing') ? { text: t('state.nothing'), done: false }
    : { text: t('state.valid'), done: true };
  const folded = phase === 'done';

  return (
    <ol aria-label={t('page.stepsLabel')} className="m-0 flex max-w-4xl list-none flex-col gap-4 p-0">
      <ImportStepPanel step={1} title={t('step.choose')} state={step1.text} done={step1.done}>
        {folded && file ? (
          <p className="font-mono text-sm wrap-anywhere text-foreground">{file.name}</p>
        ) : (
          <ImportFilePicker
            file={file}
            problem={state.problem}
            note={state.note}
            checking={phase === 'checking'}
            hasResult={phase === 'invalid' || phase === 'nothing' || phase === 'review' || phase === 'applying'}
            canCheck={phase === 'idle' || phase === 'picked' || phase === 'checking'}
            locked={phase === 'applying'}
            onChoose={(next, many) => {
              dropDraft(draftId);
              dispatch({ type: 'choose', file: next, problem: importFileProblem(next), many });
            }}
            onCheck={() => file && void runCheck(file)}
          />
        )}
      </ImportStepPanel>
      <ImportStepPanel step={2} title={t('step.check')} state={step2.text} done={step2.done}>
        {folded ? null : <ImportCheckBody phase={phase} result={check} fileName={check?.file?.fileName ?? file?.name ?? ''} focusRef={focusRef} />}
      </ImportStepPanel>
      {(phase === 'review' || phase === 'applying') && check && check.draftId !== null ? (
        <ImportReviewSteps
          state={state}
          check={{ ...check, draftId: check.draftId }}
          focusRef={focusRef}
          discarding={discarding}
          discardFailed={discardFailed}
          onReasonChange={(reason) => dispatch({ type: 'reasonChange', reason })}
          onApply={(reason) => void apply(reason)}
          onRecheck={recheck}
          onDiscard={() => void discard()}
        />
      ) : (
        <>
          <ImportStepPanel step={3} title={t('step.review')} state={folded ? t('state.units', { n: sums, shown: formatInteger(sums) }) : pending.text} done={folded} />
          <ImportStepPanel step={4} title={t('step.apply')} state={folded ? t('state.imported') : pending.text} done={folded}>
            {state.done ? <ImportResult done={state.done} focusRef={doneFocus} onAnother={() => dispatch({ type: 'reset' })} /> : null}
          </ImportStepPanel>
        </>
      )}
    </ol>
  );
}
