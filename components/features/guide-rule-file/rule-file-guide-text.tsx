import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { boldName } from '@/components/features/guide/guide-target-link';
import { PRICE_METHODS } from '@/lib/rules/standard/schemas-product-type-price';
import { SHARED_UNIT_NAMES } from '@/lib/rules/standard/schemas-shared';

/** `<code>` in guide-rule-file.json: a name of the file (a key, a value) shown as it is written, so it is marked English. */
export const codeName = (chunks: ReactNode) => (
  <code lang="en" className="rounded bg-item-hover px-1 py-0.5 font-mono text-[0.85em] wrap-anywhere">
    {chunks}
  </code>
);

/** Same words as the field sentences use for the characters of a name pattern, passed in so the message needs no literal braces. */
const TOKENS = { tokenName: '{name}', tokenN: '{n}', tokenRecipient: '{recipient}' };

/** Counts the prose says out loud, taken from the schema so they cannot go stale. */
const COUNTS = { methods: String(PRICE_METHODS.length), shared: String(SHARED_UNIT_NAMES.length) };

type Values = Record<string, string | number>;
type Translate = {
  (key: string, values?: Values): string;
  rich: (key: string, values?: Record<string, unknown>) => ReactNode;
};

/**
 * The page's translator: `text` for a message without tags, `rich` for one with `<code>` / `<b>` (a `<b>` is always the
 * name of a button or a screen, as in the other guide pages), `app` for a message of any other namespace (a UI name, the
 * sentence the app shows for an issue). Keys are built from the schema, so they are plain strings here and the tests prove
 * each one exists in both languages.
 */
export async function guideRuleFileText() {
  const guide = (await getTranslations('guideRuleFile')) as unknown as Translate;
  const root = (await getTranslations()) as unknown as Translate;
  return {
    text: (key: string, values?: Values) => guide(key, values),
    rich: (key: string, values: Values = {}) => guide.rich(key, { code: codeName, b: boldName, ...TOKENS, ...COUNTS, ...values }),
    app: (key: string, values?: Values) => root(key, values),
  };
}
