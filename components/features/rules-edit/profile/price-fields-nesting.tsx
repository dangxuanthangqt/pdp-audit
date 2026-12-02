'use client';

import { useTranslations } from 'next-intl';
import { DecisionFields } from '../fields/decision-fields';
import { PartIssues } from '../fields/field-error';
import { WordListEditor } from '../fields/word-list-editor';
import type { PriceFieldsProps } from './price-fields-fixed';
import { TokenField } from './price-pair-field';

/** Method `nesting`: the non-license prices that are accepted (a list of numbers) and one license price. */
export function PriceFieldsNesting({ price, onChange }: PriceFieldsProps) {
  const t = useTranslations('rulesProfileEdit.nesting');
  return (
    <div className="flex flex-col gap-5">
      <PartIssues template="price.allowed" />
      <WordListEditor numbers template="price.allowed.non_license" label={t('allowed')} itemLabel={t('value')} rows={price.nestingAllowed} onChange={(nestingAllowed) => onChange({ nestingAllowed })} />
      <TokenField amount template="price.allowed.license" label={t('license')} value={price.nestingLicense} onChange={(nestingLicense) => onChange({ nestingLicense })} />
      <DecisionFields template="price.allowed.decision" value={price.nestingDecision} onChange={(nestingDecision) => onChange({ nestingDecision })} />
    </div>
  );
}
