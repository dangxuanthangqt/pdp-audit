import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { HowItWorksGuideBody } from '@/components/features/guide-how-it-works/how-it-works-guide-body';

// /how-it-works: a menu page of its own (not under /guide). Fixed content (no loader, no database, no force-dynamic), rendered
// on each request because the UI language (cookie) changes what is rendered. It explains how checks work, not one screen of
// the app, so it is not in the per-screen guide registry; /guide links to it from its side flows.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('guideHowItWorks');
  return { title: t('title') };
}

export default function HowItWorksGuidePage() {
  return <HowItWorksGuideBody />;
}
