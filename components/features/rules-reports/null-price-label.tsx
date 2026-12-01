import { CircleHelp, CircleSlash } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { NullPriceLabelKey } from './product-type-price-view-model';

/** A price nobody gives: a neutral pill with an icon (not sold in that version, or not confirmed yet), never a number. */
export function NullPriceLabel({ labelKey }: { labelKey: NullPriceLabelKey }) {
  const t = useTranslations('rules.labels.nullPrice');
  const Icon = labelKey === 'unknown' ? CircleHelp : CircleSlash;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-item-hover px-2 py-0.5 text-xs font-medium whitespace-nowrap text-foreground/80 ring-1 ring-foreground/5 ring-inset">
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {t(labelKey)}
    </span>
  );
}
