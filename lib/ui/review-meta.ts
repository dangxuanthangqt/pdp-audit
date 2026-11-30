import { CheckCircle2, Wrench, Hammer, type LucideIcon } from 'lucide-react';

import type { ReviewStatus } from '@/lib/checks/model';

// Review values (`ReviewStatus`, `REVIEW_STATUSES`) live in lib/checks/model.ts; this file only adds the UI meta.

export interface ReviewMeta {
  label: string;
  icon: LucideIcon;
  tone: string;
}

export const REVIEW_META: Record<ReviewStatus, ReviewMeta> = {
  OK: { label: 'Ổn', icon: CheckCircle2, tone: 'text-status-pass bg-status-pass-bg' },
  NEEDS_FIX: { label: 'Cần sửa', icon: Wrench, tone: 'text-status-manual bg-status-manual-bg' },
  FIXED: { label: 'Đã sửa', icon: Hammer, tone: 'text-status-noref bg-status-noref-bg' },
};

export const NOT_REVIEWED_LABEL = 'Chưa review';
