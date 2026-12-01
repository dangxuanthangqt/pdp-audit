import { BadgeCheck } from 'lucide-react';
import type { Decision } from '@/lib/rules/decision-schema';
import { cn } from '@/lib/ui/cn';

/** Who decided a rule value, when, from what source and why, next to the value (muted, small). Nothing for no decision. */
export function DecisionLabel({ decision, className }: { decision: Decision | null; className?: string }) {
  if (!decision) return null;
  const meta = [decision.decided_by, decision.decided_on].filter(Boolean).join(' · ');
  return (
    <p lang="vi" className={cn('flex items-start gap-1 text-xs text-muted-foreground', className)}>
      <BadgeCheck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <span>
        Quyết định: {meta} · <span lang="en">{decision.source}</span>
        {decision.note ? <> — <span lang="en">{decision.note}</span></> : null}
      </span>
    </p>
  );
}
