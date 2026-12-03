'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { formatInteger } from '@/i18n/format-integer';
import type { ParentRow } from '../shared-units/collection-children-model';
import { RefreshedNote } from './refreshed-note';
import { tryChildren, type ChildrenTryAnswer } from './try-api-client';
import { TryBlock } from './try-button';
import { useTryIt } from './use-try-it';

/** The parents with a name and the bubble handles typed in them (an empty box is not looked up). */
export function childrenTryBody(parents: readonly ParentRow[]) {
  return {
    parents: parents
      .filter((p) => p.parent.trim() !== '')
      .map((p) => ({ parent: p.parent.trim(), children: p.children.map((c) => c.handle.trim()).filter((h) => h !== '') })),
  };
}

function Answer({ answer }: { answer: ChildrenTryAnswer }) {
  const t = useTranslations('rulesTry.children');
  return (
    <>
      <p className="font-medium text-foreground">{answer.ok ? t('ok', { n: answer.checked, shown: formatInteger(answer.checked) }) : t('problems')}</p>
      {answer.unknownParents.length > 0 ? (
        <div>
          <p className="text-foreground">{t('unknownParents')}</p>
          <ul className="list-disc pl-5 text-foreground">{answer.unknownParents.map((p) => <li key={p} className="[overflow-wrap:anywhere]">{p}</li>)}</ul>
        </div>
      ) : null}
      {answer.unknownHandles.length > 0 ? (
        <div>
          <p className="text-foreground">{t('unknownHandles')}</p>
          <ul className="list-disc pl-5 text-foreground">
            {answer.unknownHandles.map((u) => <li key={`${u.parent}/${u.handle}`} className="[overflow-wrap:anywhere]">{t('handleUnder', { handle: u.handle, parent: u.parent })}</li>)}
          </ul>
        </div>
      ) : null}
      <RefreshedNote at={answer.collectionsRefreshedAt} />
    </>
  );
}

/** "Try the bubbles": which typed handles are not a collection of the scanned table. */
export function ChildrenTryResult({ parents }: { parents: readonly ParentRow[] }) {
  const t = useTranslations('rulesTry.children');
  const body = useMemo(() => childrenTryBody(parents), [parents]);
  const { status, answer, run } = useTryIt(tryChildren, body);
  return (
    <TryBlock status={status} onRun={() => void run()} label={t('button')}>
      {answer ? <Answer answer={answer} /> : null}
    </TryBlock>
  );
}
