import {
  CheckCircle2,
  Clock,
  Eye,
  HelpCircle,
  MinusCircle,
  XCircle,
  type LucideIcon,
} from 'lucide-react';

import type { CheckStatus } from '@/lib/checks/model';
export { isCheckStatus, type CheckStatus } from '@/lib/checks/model';

// The six audit result statuses (`STATUSES`) live in lib/checks/model.ts. Always rendered as icon + label + token
// colour, never colour alone.

// The label is `common.status.<status>` (messages/*/common.json); rule / reason text stays English, it is data.
export interface StatusMeta {
  icon: LucideIcon;
  /** Tailwind classes (tokens mapped in app/globals.css): text colour + tinted background. */
  tone: string;
  /** Token names, used by the contrast test and for non-Tailwind consumers (e.g. Excel colours later). */
  fgToken: `--status-${string}-fg`;
  bgToken: `--status-${string}-bg`;
}

// FAIL uses the dedicated --status-fail-* red, NOT the brand-red primary.
export const STATUS_META: Record<CheckStatus, StatusMeta> = {
  PASS: { icon: CheckCircle2, tone: 'text-status-pass bg-status-pass-bg', fgToken: '--status-pass-fg', bgToken: '--status-pass-bg' },
  FAIL: { icon: XCircle, tone: 'text-status-fail bg-status-fail-bg', fgToken: '--status-fail-fg', bgToken: '--status-fail-bg' },
  MANUAL: { icon: Eye, tone: 'text-status-manual bg-status-manual-bg', fgToken: '--status-manual-fg', bgToken: '--status-manual-bg' },
  NO_REFERENCE: { icon: HelpCircle, tone: 'text-status-noref bg-status-noref-bg', fgToken: '--status-noref-fg', bgToken: '--status-noref-bg' },
  SKIPPED: { icon: MinusCircle, tone: 'text-status-skipped bg-status-skipped-bg', fgToken: '--status-skipped-fg', bgToken: '--status-skipped-bg' },
  PENDING: { icon: Clock, tone: 'text-status-pending bg-status-pending-bg', fgToken: '--status-pending-fg', bgToken: '--status-pending-bg' },
};
