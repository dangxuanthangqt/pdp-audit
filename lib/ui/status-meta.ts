import {
  CheckCircle2,
  Clock,
  Eye,
  HelpCircle,
  MinusCircle,
  XCircle,
  type LucideIcon,
} from 'lucide-react';

/** The six audit result statuses. Always rendered as icon + label + token colour, never colour alone. */
export const CHECK_STATUSES = ['PASS', 'FAIL', 'MANUAL', 'NO_REFERENCE', 'SKIPPED', 'PENDING'] as const;
export type CheckStatus = (typeof CHECK_STATUSES)[number];

export interface StatusMeta {
  /** Vietnamese UI label (rule / reason text stays English, it is data). */
  label: string;
  icon: LucideIcon;
  /** Tailwind classes (tokens mapped in app/globals.css): text colour + tinted background. */
  tone: string;
  /** Token names, used by the contrast test and for non-Tailwind consumers (e.g. Excel colours later). */
  fgToken: `--status-${string}-fg`;
  bgToken: `--status-${string}-bg`;
}

// FAIL uses the dedicated --status-fail-* red, NOT the brand-red primary.
export const STATUS_META: Record<CheckStatus, StatusMeta> = {
  PASS: { label: 'Đạt', icon: CheckCircle2, tone: 'text-status-pass bg-status-pass-bg', fgToken: '--status-pass-fg', bgToken: '--status-pass-bg' },
  FAIL: { label: 'Lỗi', icon: XCircle, tone: 'text-status-fail bg-status-fail-bg', fgToken: '--status-fail-fg', bgToken: '--status-fail-bg' },
  MANUAL: { label: 'Kiểm tay', icon: Eye, tone: 'text-status-manual bg-status-manual-bg', fgToken: '--status-manual-fg', bgToken: '--status-manual-bg' },
  NO_REFERENCE: { label: 'Thiếu tham chiếu', icon: HelpCircle, tone: 'text-status-noref bg-status-noref-bg', fgToken: '--status-noref-fg', bgToken: '--status-noref-bg' },
  SKIPPED: { label: 'Bỏ qua', icon: MinusCircle, tone: 'text-status-skipped bg-status-skipped-bg', fgToken: '--status-skipped-fg', bgToken: '--status-skipped-bg' },
  PENDING: { label: 'Chờ xử lý', icon: Clock, tone: 'text-status-pending bg-status-pending-bg', fgToken: '--status-pending-fg', bgToken: '--status-pending-bg' },
};

export function isCheckStatus(value: unknown): value is CheckStatus {
  return typeof value === 'string' && (CHECK_STATUSES as readonly string[]).includes(value);
}
