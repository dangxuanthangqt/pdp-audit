'use client';

import { useTranslations } from 'next-intl';
import { formatInteger } from '@/i18n/format-integer';
import { summarizeChangePlain } from '../review/plain-summary-view-model';
import type { UnitDiff } from '../review/draft-api-types';

/**
 * Above the unit-by-unit difference: the change in a few plain lines ("Added 2 product profiles", "Changed Shared
 * thresholds (3 places)"), counted from the same difference so the numbers always add up to the units below.
 */
export function ImportPlainSummary({ diff }: { diff: readonly UnitDiff[] }) {
  const t = useTranslations('rulesEdit');
  const tRules = useTranslations('rules.labels.sharedUnit');
  const lines = summarizeChangePlain(diff);
  if (lines.length === 0) return null;
  return (
    <section aria-labelledby="import-plain-summary" className="flex flex-col gap-2">
      <h3 id="import-plain-summary" className="text-sm font-medium text-heading">{t('plain.heading')}</h3>
      <ul className="flex flex-col gap-1 text-sm text-foreground">
        {lines.map((line) => (
          <li key={line.kind === 'profile' ? `profile-${line.change}` : `shared-${line.unit}`}>
            {line.kind === 'profile'
              ? t(`plain.profile.${line.change}`, { n: line.n, shown: formatInteger(line.n) })
              : t('plain.shared', { verb: t(`diff.${line.change}`), unit: tRules(line.unit), n: line.leaves, shown: formatInteger(line.leaves) })}
          </li>
        ))}
      </ul>
    </section>
  );
}
