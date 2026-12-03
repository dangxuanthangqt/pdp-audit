import { Settings } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/button';
import { sharedUnitEditHref } from './rules-edit-routes';

/** The shared settings that belong to one screen: the season list of /season, the manual bubbles of /collections. */
export type ScreenSettingsUnit = 'seasons' | 'collection-children';

/**
 * "Settings" button for a screen whose data comes from one shared settings group: goes straight to that group's edit form
 * (/rules/shared/<name>/edit), so the person does not have to find it among the 8 groups of the rules page. The visible word
 * is the same on every screen; the accessible name adds which group it opens (it still contains the visible word).
 */
export function SharedSettingsLink({ unit }: { unit: ScreenSettingsUnit }) {
  const t = useTranslations('rulesSharedEdit.entry');
  const tLabels = useTranslations('rules.labels.sharedUnit');
  return (
    <Link href={sharedUnitEditHref(unit)} className={buttonVariants({ variant: 'secondary' })} aria-label={t('settingsLabel', { name: tLabels(unit) })}>
      <Settings aria-hidden="true" />
      {t('settings')}
    </Link>
  );
}
