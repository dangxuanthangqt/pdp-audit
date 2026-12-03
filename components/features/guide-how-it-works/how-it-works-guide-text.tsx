import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { boldName } from '@/components/features/guide/guide-target-link';
import { codeName } from '@/components/features/guide-rule-file/rule-file-guide-text';

type Translate = {
  (key: string): string;
  rich: (key: string, values?: Record<string, unknown>) => ReactNode;
};

/**
 * The page's translator over `guideHowItWorks`: `text` for a message without tags, `rich` for one with `<b>` (a name the
 * reader sees in the UI: a button, a page, a status label) or `<code>` (data shown as the app writes it: a row key, an Odoo
 * column, a reason sentence). Keys are built from the section lists, so they are plain strings here; the parity test proves
 * each one exists in both languages.
 */
export async function howItWorksText() {
  const t = (await getTranslations('guideHowItWorks')) as unknown as Translate;
  return {
    text: (key: string) => t(key),
    rich: (key: string) => t.rich(key, { b: boldName, code: codeName }),
  };
}

export type HowItWorksText = Awaited<ReturnType<typeof howItWorksText>>;
