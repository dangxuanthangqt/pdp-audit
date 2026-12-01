import { CheckCircle2, Wrench, Hammer, type LucideIcon } from 'lucide-react';

import type { ReviewStatus } from '@/lib/checks/model';

// Review values (`ReviewStatus`, `REVIEW_STATUSES`) live in lib/checks/model.ts; this file only adds the UI meta. The label
// is `common.review.<status>`, and `common.review.none` for a row nobody reviewed (messages/*/common.json).

export interface ReviewMeta {
  icon: LucideIcon;
  tone: string;
}

export const REVIEW_META: Record<ReviewStatus, ReviewMeta> = {
  OK: { icon: CheckCircle2, tone: 'text-status-pass bg-status-pass-bg' },
  NEEDS_FIX: { icon: Wrench, tone: 'text-status-manual bg-status-manual-bg' },
  // Neutral, not amber: fixed and waiting for the next scan, nobody has to act (M7; amber is only NEEDS_FIX / MANUAL).
  FIXED: { icon: Hammer, tone: 'text-status-pending bg-status-pending-bg' },
};
