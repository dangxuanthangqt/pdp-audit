import { CheckCircle2, Wrench, Hammer, type LucideIcon } from 'lucide-react';

/** Review values as stored by the Python tool (`reviews.review_status`); empty string = not reviewed. */
export const REVIEW_STATUSES = ['OK', 'NEEDS_FIX', 'FIXED'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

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
