import type { ReactNode } from 'react';
import { Panel } from '@/components/features/shared/panel';

interface StepPanelProps {
  step: 1 | 2 | 3;
  title: string;
  /** Where this step stands, in words ("Đã có batch"): the step state is never colour or position alone. */
  state: string;
  children: ReactNode;
}

/** One numbered step of the workflow: "Bước 1/3 · Chuẩn bị" with its state beside it. The steps sit in one ordered list. */
export function StepPanel({ step, title, state, children }: StepPanelProps) {
  return (
    <li className="list-none">
      <Panel title={`Bước ${step}/3 · ${title}`} hint={state} id={`image-step-${step}`}>
        {children}
      </Panel>
    </li>
  );
}

/** A label + value pair in the batch summary. */
export function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex min-w-32 flex-col gap-0.5 rounded-control border border-border px-3 py-2">
      <dt className="text-xs text-foreground-muted">{label}</dt>
      <dd className="num text-lg font-semibold text-foreground">{value}</dd>
    </div>
  );
}
