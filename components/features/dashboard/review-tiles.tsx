import { CheckCircle2, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { REVIEW_META } from '@/lib/ui/review-meta';
import { STATUS_META } from '@/lib/ui/status-meta';
import { cn } from '@/lib/ui/cn';
import type { Dashboard } from '@/lib/views/types';
import { CountUpNumber } from './count-up-number';
import { FinalValue } from './final-value';

interface Tile {
  label: string;
  value: number;
  icon: LucideIcon;
  tone: string;
}

/**
 * The four review / Done tiles beside "Tình trạng kiểm tra" (mock .kpis). Same card as the shared StatTile (white, soft shadow,
 * tone only in the pastel icon tile), kept local because the number counts up (StatTile renders a plain number; folding the
 * two together is a later fix(ui-shared) commit). The label reads above the number, but in the DOM the number <p> comes
 * right before the label <p>: tests/e2e/dashboard.spec.ts reads `preceding-sibling::p[1]` of each label.
 */
export function ReviewTiles({ reviews, tiles }: { reviews: Dashboard['reviews']; tiles: Dashboard['tiles'] }) {
  const t = useTranslations('dashboard.tiles');
  const tReview = useTranslations('common.review');
  const items: Tile[] = [
    {
      label: t('reviewOk', { status: tReview('OK') }),
      value: reviews.ok,
      icon: REVIEW_META.OK.icon,
      tone: REVIEW_META.OK.tone,
    },
    {
      label: tReview('FIXED'),
      value: reviews.fixed,
      icon: REVIEW_META.FIXED.icon,
      tone: REVIEW_META.FIXED.tone,
    },
    {
      label: t('needsFix', { status: tReview('NEEDS_FIX') }),
      value: tiles.needs_fix,
      icon: REVIEW_META.NEEDS_FIX.icon,
      tone: REVIEW_META.NEEDS_FIX.tone,
    },
    {
      label: t('done'),
      value: tiles.done,
      icon: CheckCircle2,
      tone: STATUS_META.PASS.tone,
    },
  ];
  return (
    <ul className="dash-enter dash-i-3 dash-kpis grid gap-3">
      {items.map(({ label, value, icon: Icon, tone }) => (
        <li key={label} className="flex min-w-0 flex-col gap-2.5 rounded-card bg-surface p-4 shadow-card">
          <span className={cn('flex size-9 items-center justify-center rounded-xl', tone)}>
            <Icon aria-hidden="true" className="size-5" />
          </span>
          <p className="num order-2 text-[1.625rem] leading-none font-bold text-foreground tabular-nums [overflow-wrap:anywhere]">
            <CountUpNumber value={value} />
          </p>
          <p className="order-1 text-sm text-pretty text-muted-foreground">{label}</p>
          <FinalValue value={value} />
        </li>
      ))}
    </ul>
  );
}
