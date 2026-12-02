import { BadgeCheck } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { Decision } from '@/lib/rules/decision-schema';
import { cn } from '@/lib/ui/cn';
import { decisionByText, decisionNoteText, decisionSourceText, type ProvenanceText } from './rule-provenance-text';

/** Who decided a rule value, when, from what source and why, next to the value (muted, small). Nothing for no decision. */
export function DecisionLabel({ decision, className }: { decision: Decision | null; className?: string }) {
  const t = useTranslations('rules.decision');
  const locale = useLocale();
  if (!decision) return null;
  const text = (shown: ProvenanceText<'originalRules' | 'originalRulesFile' | 'ruleDocument'>) => ('raw' in shown ? shown.raw : t(shown.key));
  const meta = [text(decisionByText(decision.decided_by)), decision.decided_on].filter(Boolean).join(' · ');
  const note = decisionNoteText(decision.note);
  return (
    <p lang={locale} className={cn('flex items-start gap-1 text-xs text-muted-foreground', className)}>
      <BadgeCheck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <span>
        {t.rich(note ? 'withNote' : 'plain', {
          meta,
          source: text(decisionSourceText(decision.source)),
          note: note ?? '',
          en: (chunks: ReactNode) => <span lang="en">{chunks}</span>,
        })}
      </span>
    </p>
  );
}
