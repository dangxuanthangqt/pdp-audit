import { Settings } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/button';
import { sharedUnitEditHref } from './rules-edit-routes';

/** The shared settings that belong to one screen: the season list of /season, the manual bubbles of /collections. */
export type ScreenSettingsUnit = 'seasons' | 'collection-children';

/**
 * Button for a screen whose data comes from one shared settings group: goes straight to that group's edit form
 * (/rules/shared/<name>/edit), so the person does not have to find it among the 8 groups of the rules page. The text names
 * what it edits on that screen ("Sửa mùa vụ", "Sửa bubble nhập tay"), not a bare "Settings": that word is already the sidebar
 * item of a different, read-only page.
 */
export function SharedSettingsLink({ unit }: { unit: ScreenSettingsUnit }) {
  const t = useTranslations('rulesSharedEdit.entry.screenSettings');
  return (
    <Link href={sharedUnitEditHref(unit)} className={buttonVariants({ variant: 'secondary' })}>
      <Settings aria-hidden="true" />
      {t(unit)}
    </Link>
  );
}
