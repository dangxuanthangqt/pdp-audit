import { CheckCircle2, Circle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Panel } from '@/components/features/shared/panel';
import { cn } from '@/lib/ui/cn';

interface StepPanelProps {
  step: 1 | 2 | 3;
  title: string;
  /** Where this step stands, in words ("Đã có batch"): the step state is never colour or position alone. */
  state: string;
  /** Display only: the step already left something behind (pass tone + tick); otherwise a neutral pill. */
  done?: boolean;
  children: ReactNode;
}

/**
 * One numbered step of the workflow: "Bước 1/3 · Chuẩn bị" with its state as a pill beside it (inside the h2, so the
 * region is still named "Bước n/3 …"). Icon + words carry the state; the tone only repeats it. The steps sit in one ordered list.
 */
export function StepPanel({ step, title, state, done = false, children }: StepPanelProps) {
  const t = useTranslations('imageCheck');
  const Icon = done ? CheckCircle2 : Circle;
  const pill = (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 align-middle text-xs font-medium',
        done ? 'bg-status-pass-bg text-status-pass' : 'bg-item-hover text-muted-foreground',
      )}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {state}
    </span>
  );
  return (
    <li className="list-none">
      <Panel title={t('stepTitle', { step: String(step), title })} hint={pill} id={`image-step-${step}`}>
        {children}
      </Panel>
    </li>
  );
}

/**
 * The <dl> of a row of facts: one stat row, no boxes. Two columns on phones, four from sm; hairlines split the columns
 * (Fact draws them, so the first fact of each row has none).
 */
export const FACTS_CLASS = 'grid grid-cols-2 gap-y-3 sm:grid-cols-4';

/**
 * A label + value pair in a facts row. The <dt> stays before its <dd> in the DOM (tests read the dd after a dt); the
 * number shows on top through flex-col-reverse. Numbers get thousands separators.
 */
export function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end gap-0.5 border-l border-border pl-4 max-sm:odd:border-l-0 max-sm:odd:pl-0 sm:first:border-l-0 sm:first:pl-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="num text-2xl font-semibold [overflow-wrap:anywhere] text-foreground">{typeof value === 'number' ? value.toLocaleString('en-US') : value}</dd>
    </div>
  );
}
