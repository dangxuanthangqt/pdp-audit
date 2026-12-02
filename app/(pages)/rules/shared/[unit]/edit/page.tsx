import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { loadSharedUnitEdit } from '@/components/features/rules-edit/shared-units/load-shared-unit-edit';
import { SharedUnitEditor } from '@/components/features/rules-edit/shared-units/shared-unit-editor';
import { sharedUnitHref } from '@/components/features/rules-reports/rule-links';
import { RulesStateBanner } from '@/components/features/rules-reports/rules-state-banner';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { PageHeader } from '@/components/shell/page-header';
import { isSharedUnitName } from '@/lib/rules/standard/schemas-shared';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ unit: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rulesSharedEdit');
  return { title: t('page.title') };
}

/**
 * /rules/shared/<name>/edit: change one of the 8 shared settings (thresholds, naming, Odoo columns, …) with its own form. Not a
 * fifth tab: its own header with the trail Dashboard › Rules › Shared settings › <the setting>. A name that is not one of the 8 is
 * a 404. The "Shared settings" crumb leads back to the panel of this group. The form is keyed by the rules version: "Open the new version" reloads the page and the form is made again.
 */
export default async function EditSharedUnitPage({ params }: Props) {
  const { unit } = await params;
  if (!isSharedUnitName(unit)) notFound();
  const loaded = await loadSharedUnitEdit(unit);
  const t = await getTranslations('rulesSharedEdit');
  const tSection = await getTranslations('shell.sections');
  const tRules = await getTranslations('rules');
  if (loaded.state !== 'ok') return <><PageHeader title={t('page.title')} /><LoadProblem problem={loaded} /></>;
  const { data } = loaded;
  const crumbs = [
    { label: tSection('dashboard'), href: '/' },
    { label: tRules('title'), href: '/rules' },
    { label: tRules('tabs.shared'), href: sharedUnitHref(unit) },
    { label: tRules(`labels.sharedUnit.${unit}`) },
  ];
  return (
    <>
      <PageHeader title={t('page.title')} description={t('page.description')} crumbs={crumbs} />
      <RulesStateBanner state={data.state} />
      <SharedUnitEditor key={data.version} unit={unit} initialValue={data.value} baseVersion={data.version} info={data.info} odoo={data.odoo} actor={data.actor} today={data.today} />
    </>
  );
}
