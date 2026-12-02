import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { loadProfileEdit } from '@/components/features/rules-edit/profile/load-profile-edit';
import { ProfileEditor } from '@/components/features/rules-edit/profile/profile-editor';
import { RulesStateBanner } from '@/components/features/rules-reports/rules-state-banner';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { PageHeader } from '@/components/shell/page-header';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rulesProfileEdit');
  return { title: t('page.editTitle') };
}

/**
 * /rules/product-types/<code>/edit: change one profile (price, name, Cover / Inside, notes, decisions), rename it or delete it.
 * Not a fifth tab: its own header with the trail Dashboard › Rules › Product types › <configuration>. A code that is not a
 * profile is a 404. The form is keyed by the rules version: "Open the new version" reloads the page and the form is made again.
 */
export default async function EditProfilePage({ params }: Props) {
  const { slug } = await params;
  const loaded = await loadProfileEdit({ mode: 'edit', slug });
  const t = await getTranslations('rulesProfileEdit');
  const tSection = await getTranslations('shell.sections');
  const tRules = await getTranslations('rules');
  if (loaded.state !== 'ok') return <><PageHeader title={t('page.editTitle')} /><LoadProblem problem={loaded} /></>;
  const data = loaded.data;
  const crumbs = [
    { label: tSection('dashboard'), href: '/' },
    { label: tRules('title'), href: '/rules' },
    { label: tRules('tabs.productTypes'), href: `/rules#${slug}` },
    { label: data.value?.configuration ?? slug },
  ];
  return (
    <>
      <PageHeader title={t('page.editTitle')} description={t('page.editDescription')} crumbs={crumbs} />
      <RulesStateBanner state={data.state} />
      <ProfileEditor
        key={data.version} mode="edit" initialValue={data.value} originalSlug={data.originalSlug} duplicateOf={null} baseVersion={data.version}
        existing={data.existing} patternSets={data.patternSets} info={data.info} actor={data.actor} today={data.today}
      />
    </>
  );
}
