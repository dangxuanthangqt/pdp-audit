import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/ui/cn';
import { LOCALES } from '@/i18n/locale-config';
import { setLocaleAction } from '@/i18n/set-locale-action';
import { LocaleFlag } from './locale-flag';

/**
 * EN / VI switch (docs/i18n.md; English is the default): a form posting `locale` to the server action that stores the cookie, so it works before
 * any script loads; Next then renders the same URL in the chosen language. Each button names its language in that
 * language (`lang`), the current one is pressed. The name keeps the visible code ("Tiếng Việt (VI)"): a name without the
 * text on the button fails WCAG 2.5.3 (axe label-content-name-mismatch).
 */
export function LocaleSwitch({ className }: { className?: string }) {
  const t = useTranslations('shell.language');
  const current = useLocale();
  return (
    <form action={setLocaleAction} className={className}>
      <div role="group" aria-label={t('label')} className="flex items-center gap-1">
        {LOCALES.map((locale) => {
          const pressed = locale === current;
          const code = locale.toUpperCase();
          return (
            <Button
              key={locale}
              type="submit"
              name="locale"
              value={locale}
              size="sm"
              variant={pressed ? 'secondary' : 'ghost'}
              aria-pressed={pressed}
              aria-label={t('option', { name: t(`names.${locale}`), code })}
              lang={locale}
              className={cn('min-w-11 gap-1.5 md:min-w-10', pressed && 'font-semibold')}
            >
              <LocaleFlag locale={locale} />
              {code}
            </Button>
          );
        })}
      </div>
    </form>
  );
}
