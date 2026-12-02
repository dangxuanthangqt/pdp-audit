import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { loadProfileEdit } from '@/components/features/rules-edit/profile/load-profile-edit';
import { ProfileEditor } from '@/components/features/rules-edit/profile/profile-editor';
import { RulesStateBanner } from '@/components/features/rules-reports/rules-state-banner';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { PageHeader } from '@/components/shell/page-header';

export const dynamic = 'force-dynamic';

interface Props {
  searchParams: Promise<{ from?: string | string[] }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rulesProfileEdit');
  return { title: t('page.newTitle') };
}

/**
 * /rules/product-types/new: add a profile, blank or (with `?from=<code>`) copied from another one: the values are copied, the
 * decisions and the configuration are not. A `from` that is not a profile is a 404. The code the new configuration gives
 * must be free: the server would replace a profile that has it, so the form refuses it.
 */
export default async function NewProfilePage({ searchParams }: Props) {
  const raw = (await searchParams).from;
  const from = typeof raw === 'string' && raw !== '' ? raw : undefined;
  const loaded = await loadProfileEdit({ mode: 'new', from });
  const t = await getTranslations('rulesProfileEdit');
  const tSection = await getTranslations('shell.sections');
  const tRules = await getTranslations('rules');
  if (loaded.state !== 'ok') return <><PageHeader title={t('page.newTitle')} /><LoadProblem problem={loaded} /></>;
  const data = loaded.data;
  const crumbs = [
    { label: tSection('dashboard'), href: '/' },
    { label: tRules('title'), href: '/rules' },
    { label: tRules('tabs.productTypes'), href: '/rules' },
    { label: t('page.newTitle') },
  ];
  return (
    <>
      <PageHeader title={t('page.newTitle')} description={t('page.newDescription')} crumbs={crumbs} />
      <RulesStateBanner state={data.state} />
      <ProfileEditor
        key={`${data.version}-${from ?? ''}`} mode="new" initialValue={data.value} originalSlug={null} duplicateOf={data.duplicateOf} baseVersion={data.version}
        existing={data.existing} patternSets={data.patternSets} info={data.info} actor={data.actor} today={data.today}
      />
    </>
  );
}
