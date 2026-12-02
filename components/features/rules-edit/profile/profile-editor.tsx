'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/features/shared/confirm-dialog';
import { Panel } from '@/components/features/shared/panel';
import { Banner } from '@/components/shell/banner';
import { formatInteger } from '@/i18n/format-integer';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';
import { DecisionDefaults } from '../fields/decision-fields';
import { FieldContext } from '../fields/field-context';
import { LiveSamplePreview } from '../preview/live-sample-preview';
import { useFocusFieldFromUrl } from '../fields/use-focus-field-from-url';
import { IssueRow } from '../review/issue-row';
import { hasRepeatedKeys } from './price-form-model';
import { rowIndexOf } from './issue-field-map';
import { ProfileActionsBar, type BarState } from './profile-actions-bar';
import { ProfileConflictBanner } from './profile-conflict-banner';
import { ProfileDeleteSection } from './profile-delete-section';
import { ProfileDescriptionSection } from './profile-description-section';
import { ProfileDoneBlock } from './profile-done-block';
import { changedHints, isDirty } from './profile-dirty';
import { knownTemplates, requiredTemplates, type FieldInfo } from './profile-field-info';
import { blankForm, toForm, toValue, type ProfileForm } from './profile-form-model';
import { ProfileGeneralSection } from './profile-general-section';
import { ProfileNameSection } from './profile-name-section';
import { ProfileNotesSection } from './profile-notes-section';
import { ProfilePriceSection } from './profile-price-section';
import { ProfileReviewSteps } from './profile-review-steps';
import { slugState, unitToSend, type ExistingProfile, type SlugState } from './profile-slug-guard';
import { visibleSplit } from './profile-visible-issues';
import { useProfileCheck } from './use-profile-check';
import { useProfileLeaveGuard } from './use-profile-leave-guard';
import { useProfileReview } from './use-profile-review';

export interface ProfileEditorProps {
  mode: 'edit' | 'new';
  /** The profile to edit, or the copy to start the add page from (null: a blank one). */
  initialValue: ProductType | null;
  /** The code the profile has now (edit only). */
  originalSlug: string | null;
  /** The configuration this page was duplicated from, if it was. */
  duplicateOf: string | null;
  /** The add page counts changes against this (null: the blank profile). Absent: the value the page opened with. */
  baseline?: ProductType | null;
  baseVersion: number;
  existing: readonly ExistingProfile[];
  patternSets: readonly string[];
  info: readonly FieldInfo[];
  actor: string;
  today: string;
}

/**
 * The profile form (edit and add): five panels in one scrolling column, checked as it is typed (use-profile-check.ts),
 * with the review of the change in place of the form once "Review the changes" is pressed (the form stays in the page,
 * hidden, so Back keeps what was typed). Everything the server says goes under the field it is about. Nothing is written
 * before the last confirm; leaving with unsaved edits asks first.
 */
export function ProfileEditor(props: ProfileEditorProps) {
  const { mode, initialValue, baseline, originalSlug, duplicateOf, baseVersion, existing, patternSets, info, actor, today } = props;
  const t = useTranslations('rulesProfileEdit');
  const router = useRouter();
  const [start] = useState(() => {
    const form = initialValue ? toForm(initialValue) : blankForm();
    const from = baseline === undefined ? form : baseline ? toForm(baseline) : blankForm();
    return { form, value: toValue(from), method: form.price.method };
  });
  const [form, setForm] = useState<ProfileForm>(start.form);
  const [revealed, setRevealed] = useState(mode === 'edit');
  const [announce, setAnnounce] = useState('');
  const [focusTick, setFocusTick] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLDivElement>(null);
  useFocusFieldFromUrl(formRef);
  const patch = (p: Partial<ProfileForm>) => setForm((f) => ({ ...f, ...p }));

  const value = useMemo(() => toValue(form), [form]);
  const dirty = isDirty(value, start.value);
  const typed = slugState({ mode, originalSlug, configuration: form.configuration, existing });
  const typedUnit = typed.kind === 'empty' || typed.kind === 'taken' ? null : unitToSend({ mode, originalSlug }, typed.slug);
  const deleteUnit = originalSlug === null ? null : `product-types/${originalSlug}`;
  // A renamed profile is sent under its old unit but the server validates it under the new key too: both are this profile's.
  const renamedUnit = typed.kind === 'renamed' ? `product-types/${typed.slug}` : null;
  const ownUnits = useMemo(() => [...new Set([typedUnit, deleteUnit, renamedUnit].filter((u): u is string => u !== null))], [typedUnit, deleteUnit, renamedUnit]);
  const index = useMemo(() => rowIndexOf(form), [form]);
  const known = useMemo(() => knownTemplates(info), [info]);
  const required = useMemo(() => requiredTemplates(info), [info]);

  const check = useProfileCheck({ unit: typedUnit, value, baseVersion, index, known, ownUnits, mode });
  // The add page: the server answered "changed", so the code is taken after all (adding would replace that profile).
  const slug: SlugState = typed.kind === 'free' && check.takenUnit !== null && check.takenUnit === typedUnit ? { kind: 'taken', slug: typed.slug, takenBy: '' } : typed;
  const saveUnit = slug.kind === 'empty' || slug.kind === 'taken' ? null : typedUnit;
  const review = useProfileReview({ mode, saveUnit, deleteUnit, value, baseVersion, index, ownUnits, slug: slug.slug, check });
  const { flow } = review;
  const finished = flow.phase === 'done';
  const guard = useProfileLeaveGuard({ dirty, draftId: flow.phase === 'review' ? flow.check.draftId : null, finished });
  const split = useMemo(() => (revealed ? check.split : visibleSplit(check.split, form)), [check.split, form, revealed]);
  const hints = useMemo(() => changedHints(value, start.value), [value, start.value]);
  const folded = flow.phase === 'review';
  const taken = slug.kind === 'taken';
  const status = check.status === 'ok' || check.status === 'warnings' || check.status === 'errors' ? (split.errors > 0 ? 'errors' : split.warnings > 0 ? 'warnings' : 'ok') : check.status;

  useEffect(() => {
    if (finished) done.current?.focus();
  }, [finished]);
  useEffect(() => {
    if (focusTick === 0) return;
    const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-error-anchor]') ?? document.querySelector<HTMLElement>('[data-orphan-anchor]');
    first?.focus();
  }, [focusTick]);

  async function startReview(kind: 'save' | 'delete') {
    setRevealed(true);
    const outcome = await review.run(kind);
    if (outcome === 'errors' && kind === 'save') {
      const errors = check.split.errors || 1;
      setAnnounce(t('check.focusFirst', { n: errors, shown: formatInteger(errors) }));
      setFocusTick((n) => n + 1);
    }
  }

  const barState: BarState = slug.kind === 'empty' ? 'needConfiguration' : taken ? 'taken' : status;
  const canReview = dirty && saveUnit !== null && !taken && check.status !== 'conflict' && !hasRepeatedKeys(form.price);
  const orphans = [...split.orphan, ...review.blocked];
  const reopen = () => router.refresh();

  if (flow.phase === 'done') return <ProfileDoneBlock done={flow.done} focusRef={done} />;
  return (
    <FieldContext issues={split.byAddress} required={required}>
      <DecisionDefaults actor={actor} today={today}>
        <div className="flex max-w-4xl flex-col gap-4">
          {check.status === 'conflict' ? <ProfileConflictBanner onReopen={reopen} /> : null}
          {duplicateOf ? <Banner variant="info" title={t('entry.duplicate')}>{t('duplicate.banner', { name: duplicateOf })}</Banner> : null}
          {review.failure ? <Banner variant="error" title={review.failure} /> : null}
          {orphans.length > 0 ? <IssueBlock title={t('issues.orphan')} issues={orphans} anchor /> : null}
          {split.other.length > 0 ? <IssueBlock title={t('issues.related')} issues={split.other} anchor={split.other.some((i) => i.severity === 'error')} /> : null}
          <form ref={formRef} aria-label={t('page.formLabel')} noValidate hidden={folded} inert={folded} onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-4">
            <ProfileGeneralSection form={form} onChange={patch} info={info} mode={mode} slug={slug} changedHint={hints.profile} />
            {form.audited ? <ProfilePriceSection price={form.price} onChange={(p) => patch({ price: { ...form.price, ...p } })} info={info} startMethod={start.method} changedHint={hints.price} /> : null}
            {form.audited ? <ProfileNameSection name={form.name} onChange={(n) => patch({ name: { ...form.name, ...n } })} patternSets={patternSets} changedHint={hints.name} /> : null}
            <ProfileDescriptionSection description={form.description} onChange={(description) => patch({ description })} info={info} changedHint={hints.description} />
            <ProfileNotesSection notes={form.notes} onChange={(notes) => patch({ notes })} />
          </form>
          {folded ? null : <LiveSamplePreview unit={saveUnit} value={value} baseVersion={baseVersion} />}
          {folded ? <p className="rounded-card bg-surface p-4 text-sm text-muted-foreground shadow-card">{t('review.folded')}</p> : null}
          {folded || flow.phase !== 'edit' ? null : (
            <>
              {review.nothing ? <p role="status" className="text-sm text-muted-foreground">{t('review.nothing')}</p> : null}
              <ProfileActionsBar
                state={barState} errors={split.errors} warnings={split.warnings} unchanged={!dirty} canReview={canReview} reviewing={review.busy === 'save'}
                onReview={() => void startReview('save')} onRetry={check.retry} cancelHref={mode === 'edit' ? `/rules#${originalSlug}` : '/rules'}
              />
              <p role="status" aria-live="polite" className="sr-only">{announce}</p>
              {mode === 'edit' ? (
                <ProfileDeleteSection name={initialValue?.configuration ?? ''} deleting={review.busy === 'delete'} blocking={review.deleteBlocking} disabled={check.status === 'conflict'} onDelete={() => void startReview('delete')} />
              ) : null}
            </>
          )}
          {flow.phase === 'review' ? (
            <ProfileReviewSteps key={flow.check.draftId} check={flow.check} onBack={review.back} onApplied={review.applied} onBlocked={review.blockedBack} onReopen={reopen} onRecheck={review.recheck} />
          ) : null}
          <ConfirmDialog
            open={guard.pendingHref !== null} onOpenChange={(open) => !open && guard.stay()} title={t('leave.title')} description={t('leave.body')}
            confirmLabel={t('leave.confirm')} onConfirm={async () => guard.leave()}
          />
        </div>
      </DecisionDefaults>
    </FieldContext>
  );
}

/** Errors the form cannot show under a field (no field for them) or that belong to another profile: one block, the rows of the review's issue list. */
function IssueBlock({ title, issues, anchor = false }: { title: string; issues: Parameters<typeof IssueRow>[0]['issue'][]; anchor?: boolean }) {
  return (
    <Panel title={title}>
      <ul role={issues.some((i) => i.severity === 'error') ? 'alert' : undefined} tabIndex={anchor ? -1 : undefined} data-orphan-anchor={anchor ? '' : undefined} className="m-0 flex list-none flex-col p-0 outline-hidden">
        {issues.map((issue, i) => <IssueRow key={`${issue.unit}-${issue.code}-${issue.path}-${i}`} issue={issue} />)}
      </ul>
    </Panel>
  );
}
