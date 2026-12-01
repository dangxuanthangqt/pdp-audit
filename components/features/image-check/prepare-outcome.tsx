import { useTranslations } from 'next-intl';
import { z } from 'zod';
import { formatInteger } from '@/i18n/format-integer';

const Outcome = z.object({
  collection: z.string().catch(''),
  products: z.number().int(),
  image_error_count: z.number().int().catch(0),
  skipped: z.object({ done: z.number().int(), configuration: z.number().int(), already_checked: z.number().int(), no_images: z.number().int() }).partial().catch({}),
});

const SKIPPED_REASONS = ['done', 'configuration', 'already_checked', 'no_images'] as const;
type SkippedReason = (typeof SKIPPED_REASONS)[number];
const isSkippedReason = (key: string): key is SkippedReason => (SKIPPED_REASONS as readonly string[]).includes(key);

/** What the prepare job left out and what went wrong, in words: a batch of 0 products must say why. */
export function PrepareOutcome({ result }: { result: unknown }) {
  const t = useTranslations('imageCheck.prepareOutcome');
  const r = Outcome.safeParse(result);
  if (!r.success) return null;
  const count = (n: number) => ({ n, shown: formatInteger(n) });
  const skipped = Object.entries(r.data.skipped)
    .filter(([, n]) => (n ?? 0) > 0)
    .map(([k, n = 0]) => (isSkippedReason(k) ? t(`skippedReasons.${k}`, count(n)) : `${formatInteger(n)} ${k}`));
  const { products, collection, image_error_count: imageErrors } = r.data;
  const main = products === 0 ? t('none') : collection ? t('batch', { collection, ...count(products) }) : t('batchThisCollection', count(products));
  return (
    <div className="flex flex-col gap-1 text-sm text-foreground-body">
      <p>{main}{skipped.length ? ` ${t('skipped', { list: skipped.join(', ') })}` : ''}</p>
      {imageErrors > 0 ? <p className="font-semibold text-status-manual">{t('imageErrors', count(imageErrors))}</p> : null}
    </div>
  );
}
