import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { RuleFileGuideBody } from '@/components/features/guide-rule-file/rule-file-guide-body';

// /guide/rule-file: fixed content like /guide (no loader, no database, no force-dynamic). It is rendered on each request,
// not prerendered (`ƒ` in the build output, like /guide): the UI language (cookie) changes what is rendered. A route of its own next to /guide/[screen]: it is not a screen of the app, so it is not in the
// per-screen guide registry.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('guideRuleFile');
  return { title: t('title') };
}

export default function RuleFileGuidePage() {
  return <RuleFileGuideBody />;
}
