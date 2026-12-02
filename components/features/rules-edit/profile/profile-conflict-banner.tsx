'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Banner } from '@/components/shell/banner';
import { Button } from '@/components/ui/button';
import { getLastChange, type LastChange } from './profile-rules-api';

/** "At" of a change set, `YYYY-MM-DD HH:mm:ss` in the app's time zone, shown as the minute. */
const minute = (at: string): string => at.slice(0, 16);

/**
 * The rules moved while the profile was open. The number and source of the change come from `GET /api/rules` (the latest set,
 * which may be a later one than the one that made the clash: the line says "set #N" only as far as that goes). What was typed
 * is not kept: Open the new version rebuilds the form from the new rules (no merge).
 */
export function ProfileConflictBanner({ onReopen }: { onReopen: () => void }) {
  const t = useTranslations('rulesProfileEdit.conflict');
  const tSource = useTranslations('rules.labels.changeSource') as unknown as (key: string) => string;
  const [last, setLast] = useState<LastChange | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void getLastChange().then((found) => live && setLast(found));
    return () => {
      live = false;
    };
  }, []);
  return (
    <Banner variant="warning" title={last ? t('title', { id: String(last.id) }) : t('titleUnknown')} action={<Button size="sm" onClick={onReopen}>{t('reopen')}</Button>}>
      {last ? <p className="text-xs">{t('detail', { id: String(last.id), source: tSource(last.source), at: minute(last.at) })}</p> : null}
      <p>{t('body')}</p>
    </Banner>
  );
}
