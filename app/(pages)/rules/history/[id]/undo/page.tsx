import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { UndoRefusalNotice } from '@/components/features/rules-edit/history/undo-blocked-notice';
import { UndoFlow } from '@/components/features/rules-edit/history/undo-flow';
import { UndoIntro } from '@/components/features/rules-edit/history/undo-intro';
import { REASON_MAX } from '@/components/features/rules-edit/review/reason-field';
import { loadRuleUndo } from '@/components/features/rules-reports/load-rule-standard';
import { historyFilterHref } from '@/components/features/rules-reports/rule-links';
import { RulesStateBanner } from '@/components/features/rules-reports/rules-state-banner';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { PageHeader } from '@/components/shell/page-header';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ reason?: string | string[] }>;
}

const SET_ID = /^[1-9]\d{0,8}$/;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const t = await getTranslations('rulesUndo');
  return { title: t('page.title', { id: SET_ID.test(id) ? id : '' }).trim() };
}

/**
 * /rules/history/<id>/undo: put the rules back as they were before change set <id>. Its own header with the trail Dashboard ›
 * Rules › History › Undo change #<id> (not a fifth tab). An id that is not a whole number, or that no change set has, is a 404.
 * A change set the app wrote itself, or one that was already undone, only gets its explanation (no draft is made); any other
 * makes the draft that reverses it as the page opens (UndoFlow) and reviews it like every change.
 */
export default async function UndoChangeSetPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { reason } = await searchParams;
  // Only the first text of the reason box: a person can change it, and the apply checks it like any reason.
  const initialReason = typeof reason === 'string' ? reason.slice(0, REASON_MAX) : undefined;
  if (!SET_ID.test(id)) notFound();
  const loaded = await loadRuleUndo(Number(id));
  if (loaded.state === 'not_found') notFound();
  const t = await getTranslations('rulesUndo');
  const tSection = await getTranslations('shell.sections');
  const tRules = await getTranslations('rules');
  const title = t('page.title', { id });
  if (loaded.state !== 'ok') return <><PageHeader title={title} /><LoadProblem problem={loaded} /></>;
  const { set, state } = loaded.data;
  const crumbs = [
    { label: tSection('dashboard'), href: '/' },
    { label: tRules('title'), href: '/rules' },
    { label: tRules('tabs.history'), href: historyFilterHref({ set: set.id }) },
    { label: title },
  ];
  return (
    <>
      <PageHeader title={title} description={t('page.description')} crumbs={crumbs} />
      <RulesStateBanner state={state} />
      <div className="flex max-w-4xl flex-col gap-4">
        <UndoIntro set={set} />
        {set.undoneBy !== null ? <UndoRefusalNotice id={set.id} refusal={{ kind: 'alreadyUndone', by: set.undoneBy }} autoFocus={false} /> : null}
        {set.undoneBy === null && !set.undoable ? <UndoRefusalNotice id={set.id} refusal={{ kind: 'notPossible' }} autoFocus={false} /> : null}
        {set.undoable ? <UndoFlow key={set.id} id={set.id} initialReason={initialReason} /> : null}
      </div>
    </>
  );
}
