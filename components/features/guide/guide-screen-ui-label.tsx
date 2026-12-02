import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import type { UiKey, UiLabel } from './guide-screen-spec-types';

// Tags a UI message may carry (`<num>`, `<en>`, `<time>`…). The guide shows the words only, so each tag is kept as plain text;
// `<en>` keeps its language for screen readers. Sample values go last: a tag and an argument may share a name (`{label}`).
const TEXT_TAGS = ['b', 'back', 'code', 'label', 'num', 'strong', 'time'] as const;
const nodeTags = {
  ...Object.fromEntries(TEXT_TAGS.map((tag) => [tag, (chunks: ReactNode) => chunks])),
  en: (chunks: ReactNode) => <span lang="en">{chunks}</span>,
};
const stringTags = Object.fromEntries([...TEXT_TAGS, 'en'].map((tag) => [tag, (chunks: string) => chunks]));

/** ICU sample values of a label, with `{ key }` samples (a UI word) read in the current language. */
async function sampleValues(label: UiLabel): Promise<Record<string, string | number>> {
  const t = await getTranslations();
  return Object.fromEntries(
    Object.entries(label.values ?? {}).map(([name, value]) => [name, typeof value === 'object' ? t(value.key) : value]),
  );
}

/** A UI name as plain text (table of contents, link text). */
export async function uiLabelText(label: UiLabel): Promise<string> {
  const t = await getTranslations();
  return t.markup(label.key, { ...stringTags, ...(await sampleValues(label)) });
}

/** A UI name as rendered text, for the bold name of a guide row or a table heading. */
export async function uiLabelNode(label: UiLabel): Promise<ReactNode> {
  const t = await getTranslations();
  return t.rich(label.key, { ...nodeTags, ...(await sampleValues(label)) });
}

/** Full key of a guide text (`guideScreen<Slug>.<path>`): the coverage test proves every one exists in vi and en. */
export const guideTextKey = (namespace: string, path: string) => `${namespace}.${path}` as UiKey;
