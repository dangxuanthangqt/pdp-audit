'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useMemo } from 'react';
import type { OdooColumnRow } from '../shared-units/odoo-columns-model';
import { tryOdoo, type OdooTryAnswer } from './try-api-client';
import { TryBlock } from './try-button';
import { useTryIt } from './use-try-it';

export const odooTryBody = (columns: readonly OdooColumnRow[]) => ({ columns: columns.map((c) => ({ field: c.field, header: c.header.trim() })) });

function Answer({ answer }: { answer: OdooTryAnswer }) {
  const t = useTranslations('rulesTry.odoo');
  const format = useFormatter();
  const { file } = answer;
  if (file === null) return <p className="font-medium text-foreground">{t('noFile')}</p>;
  const when = format.dateTime(new Date(file.modifiedAt), { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <>
      <p className="text-muted-foreground [overflow-wrap:anywhere]">{t('file', { name: file.name, when })}</p>
      <p className="font-medium text-foreground">{!answer.readable ? t('unreadable') : answer.ok ? t('ok') : t('problems')}</p>
      {answer.missingRequired.length > 0 ? <p className="text-foreground">{t('missingRequired', { fields: answer.missingRequired.join(', ') })}</p> : null}
      {answer.notFoundHeaders.length > 0 ? (
        <ul className="list-disc pl-5 text-foreground">
          {answer.notFoundHeaders.map((c) => <li key={c.field} className="[overflow-wrap:anywhere]">{c.header === '' ? t('emptyHeader', { field: c.field }) : t('notFound', { field: c.field, header: c.header })}</li>)}
        </ul>
      ) : null}
    </>
  );
}

/** "Try the columns": can the header row of the newest Odoo file be read with the columns as typed. */
export function OdooTryResult({ columns }: { columns: readonly OdooColumnRow[] }) {
  const t = useTranslations('rulesTry.odoo');
  const body = useMemo(() => odooTryBody(columns), [columns]);
  const { status, answer, run } = useTryIt(tryOdoo, body);
  return (
    <TryBlock status={status} onRun={() => void run()} label={t('button')}>
      {answer ? <Answer answer={answer} /> : null}
    </TryBlock>
  );
}
