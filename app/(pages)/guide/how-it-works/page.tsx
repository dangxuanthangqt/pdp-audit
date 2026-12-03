import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { HowItWorksGuideBody } from '@/components/features/guide-how-it-works/how-it-works-guide-body';

// /guide/how-it-works: fixed content like /guide and /guide/rule-file (no loader, no database, no force-dynamic), rendered on
// each request because the UI language (cookie) changes what is rendered. A route of its own next to /guide/[screen]: it
// explains how checks work, not one screen of the app, so it is not in the per-screen guide registry.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('guideHowItWorks');
  return { title: t('title') };
}

export default function HowItWorksGuidePage() {
  return <HowItWorksGuideBody />;
}
