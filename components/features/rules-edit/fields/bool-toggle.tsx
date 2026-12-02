'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { EnumSelect } from './enum-select';

interface BoolToggleProps {
  template: string;
  label: ReactNode;
  /** 'yes' | 'no', or '' for "not given" when `emptyLabel` is set. */
  value: string;
  onChange: (value: string) => void;
  yes?: string;
  no?: string;
  /** Words of "not given" (an optional yes/no that may be absent from the rules). */
  emptyLabel?: string;
  hint?: ReactNode;
}

/** A yes / no choice (a native select: it keeps "not given" as a third state, which a checkbox cannot). */
export function BoolToggle({ yes, no, ...props }: BoolToggleProps) {
  const t = useTranslations('rulesProfileEdit.choice');
  const { emptyLabel, ...rest } = props;
  return <EnumSelect {...rest} empty={emptyLabel} choices={[{ value: 'yes', label: yes ?? t('yes') }, { value: 'no', label: no ?? t('no') }]} />;
}
