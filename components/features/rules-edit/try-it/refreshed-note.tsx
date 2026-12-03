'use client';

import { useFormatter, useTranslations } from 'next-intl';

/** When the table of collections the answer was read from was last scanned (an old table can call a real handle unknown). */
export function RefreshedNote({ at }: { at: string | null }) {
  const t = useTranslations('rulesTry');
  const format = useFormatter();
  const date = at === null ? null : new Date(at);
  const text = date === null || Number.isNaN(date.getTime()) ? t('noCollections') : t('collectionsAt', { at: format.dateTime(date, { dateStyle: 'medium', timeStyle: 'short' }) });
  return <p className="text-xs text-muted-foreground">{text}</p>;
}
