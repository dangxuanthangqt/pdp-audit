'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/features/shared/confirm-dialog';
import { Panel } from '@/components/features/shared/panel';
import { Banner } from '@/components/shell/banner';
import { formatInteger } from '@/i18n/format-integer';
import type { SharedUnitName } from '@/lib/rules/standard/schemas-shared';
import { DecisionDefaults, DecisionFields } from '../fields/decision-fields';
import { FieldContext } from '../fields/field-context';
import { useFocusFieldFromUrl } from '../fields/use-focus-field-from-url';
import { isDirty } from '../profile/profile-dirty';
import { knownTemplates, requiredTemplates, type FieldInfo } from '../profile/profile-field-info';
import { ProfileActionsBar, type BarState } from '../profile/profile-actions-bar';
import { ProfileConflictBanner } from '../profile/profile-conflict-banner';
import { ProfileReviewSteps } from '../profile/profile-review-steps';
import { useProfileCheck } from '../profile/use-profile-check';
import { useProfileLeaveGuard } from '../profile/use-profile-leave-guard';
import { useProfileReview } from '../profile/use-profile-review';
import { OdooColumnsWarning } from './odoo-columns-warning';
import { SharedDoneBlock } from './shared-done-block';
import { SharedUnitIssueBlock } from './shared-unit-issue-block';
import { groupDecisionIsStale } from './shared-unit-dirty';
import { SHARED_KITS, type WithDecision } from './shared-unit-kits';
import { UnitImpactNote } from './unit-impact-note';
import type { OdooFields } from './unit-form-types';

export interface SharedUnitEditorProps {
  unit: SharedUnitName;
  /** The unit as it is in the rules now. */
  initialValue: unknown;
  baseVersion: number;
  info: readonly FieldInfo[];
  odoo: OdooFields;
  actor: string;
  today: string;
}

/**
 * The edit page of one shared setting: its form (the kit of that setting), the decision of the whole group, checked as it is
 * typed, then the review of the change in place of the form once "Review the changes" is pressed (the form stays in the page,
 * hidden, so Back keeps what was typed). The calls, the review and the leave guard are the profile form's, sending
 * `shared/<name>`. A group cannot be deleted. Nothing is written before the last confirm; leaving with unsaved edits asks first.
 */
export function SharedUnitEditor({ unit, initialValue, baseVersion, info, odoo, actor, today }: SharedUnitEditorProps) {
  const t = useTranslations('rulesSharedEdit');
  const tProfile = useTranslations('rulesProfileEdit');
  const router = useRouter();
  const { model, Form } = SHARED_KITS[unit];
  const unitKey = `shared/${unit}`;
  const [start] = useState(() => {
    const form = model.toForm(initialValue);
    return { form, value: model.toValue(form) };
  });
  const [form, setForm] = useState<WithDecision>(start.form);
  const [announce, setAnnounce] = useState('');
  const [focusTick, setFocusTick] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLDivElement>(null);
  useFocusFieldFromUrl(formRef);

  const value = useMemo(() => model.toValue(form), [model, form]);
  const dirty = isDirty(value, start.value);
  const ownUnits = useMemo(() => [unitKey], [unitKey]);
  const index = useMemo(() => model.rows(form), [model, form]);
  const known = useMemo(() => knownTemplates(info), [info]);
  const required = useMemo(() => requiredTemplates(info), [info]);

  const check = useProfileCheck({ unit: unitKey, value, baseVersion, index, known, ownUnits, mode: 'edit' });
  const review = useProfileReview({ mode: 'edit', saveUnit: unitKey, deleteUnit: null, value, baseVersion, index, ownUnits, slug: unit, check });
  const { flow } = review;
  const finished = flow.phase === 'done';
  const guard = useProfileLeaveGuard({ dirty, draftId: flow.phase === 'review' ? flow.check.draftId : null, finished });
  const folded = flow.phase === 'review';
  const { split } = check;
  const status = check.status === 'ok' || check.status === 'warnings' || check.status === 'errors' ? (split.errors > 0 ? 'errors' : split.warnings > 0 ? 'warnings' : 'ok') : check.status;

  useEffect(() => {
    if (finished) done.current?.focus();
  }, [finished]);
  useEffect(() => {
    if (focusTick === 0) return;
    const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-error-anchor]') ?? document.querySelector<HTMLElement>('[data-orphan-anchor]');
    first?.focus();
  }, [focusTick]);

  async function startReview() {
    const outcome = await review.run('save');
    if (outcome === 'errors') {
      const errors = check.split.errors || 1;
      setAnnounce(tProfile('check.focusFirst', { n: errors, shown: formatInteger(errors) }));
      setFocusTick((n) => n + 1);
    }
  }

  const canReview = dirty && check.status !== 'conflict' && !model.hasRepeatedKeys?.(form);
  const orphans = [...split.orphan, ...review.blocked];
  const reopen = () => router.refresh();
  const decisionStale = useMemo(() => groupDecisionIsStale(value, start.value), [value, start.value]);

  if (flow.phase === 'done') return <SharedDoneBlock unit={unit} changeSetId={flow.done.changeSetId} units={flow.done.units} focusRef={done} />;
  return (
    <FieldContext issues={split.byAddress} required={required}>
      <DecisionDefaults actor={actor} today={today}>
        <div className="flex max-w-4xl flex-col gap-4">
          {unit === 'odoo-columns' ? <OdooColumnsWarning /> : null}
          {check.status === 'conflict' ? <ProfileConflictBanner onReopen={reopen} /> : null}
          {review.failure ? <Banner variant="error" title={review.failure} /> : null}
          {orphans.length > 0 ? <SharedUnitIssueBlock id="shared-edit-issues-orphan" title={tProfile('issues.orphan')} issues={orphans} anchor /> : null}
          {split.other.length > 0 ? <SharedUnitIssueBlock id="shared-edit-issues-related" title={tProfile('issues.related')} issues={split.other} anchor={split.other.some((i) => i.severity === 'error')} /> : null}
          <form ref={formRef} aria-label={t('page.formLabel')} noValidate hidden={folded} inert={folded} onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-4">
            <Form form={form} onChange={(patch) => setForm((f) => ({ ...f, ...patch }))} info={info} odoo={odoo} />
            <Panel title={t('section.decision')} id="shared-edit-decision">
              <DecisionFields template="decision" value={form.decision} onChange={(decision) => setForm((f) => ({ ...f, decision }))} changedHint={decisionStale} />
            </Panel>
          </form>
          {folded ? <p className="rounded-card bg-surface p-4 text-sm text-muted-foreground shadow-card">{t('review.folded')}</p> : null}
          {folded || flow.phase !== 'edit' ? null : (
            <>
              {review.nothing ? <p role="status" className="text-sm text-muted-foreground">{tProfile('review.nothing')}</p> : null}
              <ProfileActionsBar
                state={status as BarState} errors={split.errors} warnings={split.warnings} unchanged={!dirty} canReview={canReview} reviewing={review.busy === 'save'}
                onReview={() => void startReview()} onRetry={check.retry} cancelHref={`/rules/shared#shared-${unit}`}
              />
              <p role="status" aria-live="polite" className="sr-only">{announce}</p>
            </>
          )}
          {flow.phase === 'review' ? (
            <>
              <UnitImpactNote unit={unit} />
              <ProfileReviewSteps key={flow.check.draftId} check={flow.check} onBack={review.back} onApplied={review.applied} onBlocked={review.blockedBack} onReopen={reopen} onRecheck={review.recheck} />
            </>
          ) : null}
          <ConfirmDialog
            open={guard.pendingHref !== null} onOpenChange={(open) => !open && guard.stay()} title={tProfile('leave.title')} description={t('leave.body')}
            confirmLabel={tProfile('leave.confirm')} onConfirm={async () => guard.leave()}
          />
        </div>
      </DecisionDefaults>
    </FieldContext>
  );
}
