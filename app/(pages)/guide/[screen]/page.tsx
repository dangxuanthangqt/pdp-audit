import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { guideScreenTitle } from '@/components/features/guide/guide-screen-anchors';
import { GuideScreenPageBody } from '@/components/features/guide/guide-screen-page-body';
import { isGuideScreenSlug } from '@/components/features/guide/guide-screen-pages';
import { GUIDE_SCREEN_SLUGS } from '@/components/features/guide/guide-screen-spec-types';

// /guide/<screen>: the guide of one screen. Static content like /guide (no loader, no database, no force-dynamic); the slug
// is only looked up in the registry, never turned into a path, and anything else answers 404.

interface Props {
  params: Promise<{ screen: string }>;
}

export function generateStaticParams() {
  return GUIDE_SCREEN_SLUGS.map((screen) => ({ screen }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { screen } = await params;
  return isGuideScreenSlug(screen) ? { title: await guideScreenTitle(screen) } : {};
}

export default async function GuideScreenPage({ params }: Props) {
  const { screen } = await params;
  if (!isGuideScreenSlug(screen)) notFound();
  return <GuideScreenPageBody slug={screen} />;
}
