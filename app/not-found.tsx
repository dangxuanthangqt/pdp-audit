import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { buttonVariants } from '@/components/ui/button';

/**
 * The 404 of the whole app (a wrong product, occasion or collection handle, an unknown guide page): in the UI language
 * and inside the shell, with a way back. Same look as app/error.tsx (centred, no card, no red icon: nothing to fix by
 * colour). It renders inside app/layout.tsx, so the locale cookie and the message provider are already there.
 */
export default async function NotFound() {
  const t = await getTranslations('errors.notFound');
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-3 pt-16 pb-16 text-center sm:pt-24">
      <h1 className="text-xl font-semibold text-heading">{t('title')}</h1>
      <p className="max-w-md text-sm text-pretty text-muted-foreground">{t('body')}</p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        <Link href="/" className={buttonVariants()}>{t('home')}</Link>
        <Link href="/collections" className={buttonVariants({ variant: 'secondary' })}>{t('collections')}</Link>
      </div>
    </div>
  );
}
