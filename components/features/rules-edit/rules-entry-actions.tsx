import { Download, FileUp } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/button';
import { RULES_EXPORT_URL, RULES_IMPORT_ROUTE } from './rules-edit-routes';

/**
 * The two buttons at the top of /rules (Product types tab): import a file (the main action) and download the rules in use
 * (the file to start from). Two, not four: "Download schema" and the guide sit in step 1 of the import, where they are used.
 */
export function RulesEntryActions() {
  const t = useTranslations('rulesEdit.entry');
  return (
    <>
      <Link href={RULES_IMPORT_ROUTE} className={buttonVariants()}>
        <FileUp aria-hidden="true" />
        {t('import')}
      </Link>
      <a href={RULES_EXPORT_URL} download className={buttonVariants({ variant: 'secondary' })}>
        <Download aria-hidden="true" />
        {t('export')}
      </a>
    </>
  );
}
