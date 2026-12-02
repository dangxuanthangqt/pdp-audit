'use client';

import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import { Button } from '@/components/ui/button';
import type { IssueView } from '../review/draft-api-types';
import { IssueRow } from '../review/issue-row';

interface Props {
  /** The profile's configuration as it is stored (what the products carry). */
  name: string;
  onDelete: () => void;
  deleting: boolean;
  /** The server refused the deletion: why. */
  blocking: readonly IssueView[];
  disabled: boolean;
}

/**
 * The only place that deletes a profile: the foot of the edit page. A light panel, not a red one; red is left for the last
 * confirm button, after the person has seen how many products lose their profile. The button does not delete: it opens the
 * same review as a change (the difference, the impact, the reason).
 */
export function ProfileDeleteSection({ name, onDelete, deleting, blocking, disabled }: Props) {
  const t = useTranslations('rulesProfileEdit.delete');
  return (
    <Panel title={t('heading')} id="profile-delete">
      <p className="max-w-prose text-sm text-pretty text-muted-foreground">
        {t.rich('body', { name, en: (chunks) => <span lang="en" className="font-medium text-foreground">{chunks}</span> })}
      </p>
      {blocking.length > 0 ? <ul role="alert" className="flex flex-col">{blocking.map((issue, i) => <IssueRow key={`${issue.code}-${i}`} issue={issue} />)}</ul> : null}
      <Button variant="secondary" className="w-fit" loading={deleting} disabled={disabled} onClick={onDelete}>{t('action')}</Button>
    </Panel>
  );
}
