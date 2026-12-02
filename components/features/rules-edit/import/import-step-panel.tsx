import { CheckCircle2, Circle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Panel } from '@/components/features/shared/panel';
import { cn } from '@/lib/ui/cn';

interface ImportStepPanelProps {
  step: 1 | 2 | 3 | 4;
  title: string;
  /** Where this step stands, in words: the state is never colour or position alone. */
  state: string;
  /** The step already left something behind: pass tone + tick; otherwise a neutral pill. */
  done?: boolean;
  /** No body: a step not reached yet (or already folded away) is its title and pill on one line. */
  children?: ReactNode;
}

/**
 * One numbered step of the import: "Bước 1/4 · Chọn tệp" with its state as a pill inside the h2 (so the region is still
 * named by the step). A copy of the image-check StepPanel with this screen's words; the steps sit in one ordered list.
 * Merge both into components/features/shared when a third page needs it.
 */
export function ImportStepPanel({ step, title, state, done = false, children }: ImportStepPanelProps) {
  const t = useTranslations('rulesEdit.step');
  const Icon = done ? CheckCircle2 : Circle;
  const pill = (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 align-middle text-xs font-medium', done ? 'bg-status-pass-bg text-status-pass' : 'bg-item-hover text-muted-foreground')}>
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {state}
    </span>
  );
  return (
    <li className="list-none">
      <Panel title={t('title', { step: String(step), title })} hint={pill} id={`import-step-${step}`}>
        {children ?? null}
      </Panel>
    </li>
  );
}
