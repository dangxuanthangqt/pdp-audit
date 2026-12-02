'use client';

import { useTranslations } from 'next-intl';
import { DecisionFields } from '../fields/decision-fields';
import { ListEditor } from '../fields/keyed-list-table';
import { TextField } from '../fields/text-field';
import { WordListEditor } from '../fields/word-list-editor';
import { newRid } from '../profile/form-primitives';
import { emptyPatternSet, type PatternSetRow } from './naming-model';
import { ReadOnlyField } from './read-only-field';

interface Props {
  sets: PatternSetRow[];
  onChange: (sets: PatternSetRow[]) => void;
  /** Names that two sets have. */
  repeatedNames: ReadonlySet<string>;
}

/**
 * The name patterns profiles can share, by name. A set that exists keeps its name (every profile that uses it calls it by that
 * name); only a set added here has a name to type. Not ordered: a map. Inside, the patterns are a list whose order is kept.
 */
export function PatternSetsFields({ sets, onChange, repeatedNames }: Props) {
  const t = useTranslations('rulesSharedEdit.naming');
  const tName = useTranslations('rulesProfileEdit.name');
  return (
    <ListEditor<PatternSetRow> isMap reorder={false} template="pattern_sets" label={t('sets')} rows={sets} onChange={onChange} hint={t('setsHint')} makeRow={() => emptyPatternSet(newRid())}>
      {(row, update) => (
        <div className="flex flex-col gap-3">
          {row.isNew ? (
            <TextField
              template="pattern_sets.*.key" label={t('setName')} value={row.name} onChange={(name) => update({ name })} className="max-w-sm"
              localError={repeatedNames.has(row.name) ? t('duplicateName') : undefined}
            />
          ) : (
            <ReadOnlyField template="pattern_sets.*.key" label={t('setName')} value={row.name} note={t('setNameLocked')} />
          )}
          <WordListEditor
            template="pattern_sets.*.patterns" label={t('patterns')} itemLabel={tName('pattern')} rows={row.patterns} onChange={(patterns) => update({ patterns })}
            hint={tName('patternsHint', { tokenName: '{name}', tokenN: '{n}', tokenRecipient: '{recipient}' })} parentRid={row.rid}
          />
          <DecisionFields template="pattern_sets.*.decision" value={row.decision} onChange={(decision) => update({ decision })} />
        </div>
      )}
    </ListEditor>
  );
}
