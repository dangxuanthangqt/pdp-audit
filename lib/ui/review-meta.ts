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
  // Neutral, not amber: fixed and waiting for the next scan, nobody has to act (M7; amber is only Cần sửa / Kiểm thủ công).
  FIXED: { label: 'Đã sửa', icon: Hammer, tone: 'text-status-pending bg-status-pending-bg' },
};

export const NOT_REVIEWED_LABEL = 'Chưa review';
