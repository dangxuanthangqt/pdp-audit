'use client';

import { Check, Minus } from 'lucide-react';
import { useEffect, useRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/ui/cn';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  /** Mixed state (some but not all rows selected). */
  indeterminate?: boolean;
  /** Required: checkboxes have no visible text, so the accessible name is explicit. */
  'aria-label': string;
}

// evon:ui-ux checkbox (components/choice-controls.md): a real <input type="checkbox"> with appearance-none, so Space, forms
// and screen readers work as before. 20px box, 6px radius, border --border-control (3:1, P3 full AA), hover darkens the border
// only while unchecked. Checked / mixed fill is NEUTRAL (--foreground), not the green accent: the user keeps green for the
// primary button only (DESIGN.md). Tick drawn by lucide icons, shown via peer-checked / peer-indeterminate.
const BOX =
  'peer size-5 cursor-pointer appearance-none rounded-md border-[1.5px] border-border-control bg-surface transition-colors ' +
  'not-checked:not-indeterminate:hover:border-foreground checked:border-foreground checked:bg-foreground ' +
  'indeterminate:border-foreground indeterminate:bg-foreground disabled:cursor-not-allowed disabled:opacity-50';
const MARK = 'pointer-events-none absolute inset-0 m-auto size-3.5 stroke-[3] text-surface opacity-0';

/** Native checkbox inside a 44px label hit area (the visual box stays 20px). */
export function Checkbox({ indeterminate = false, className, ...props }: CheckboxProps) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <label className="inline-flex size-11 cursor-pointer items-center justify-center">
      <span className="relative inline-flex shrink-0">
        <input ref={ref} type="checkbox" className={cn(BOX, className)} {...props} />
        <Check aria-hidden="true" className={cn(MARK, 'peer-checked:opacity-100 peer-indeterminate:opacity-0')} />
        <Minus aria-hidden="true" className={cn(MARK, 'peer-indeterminate:opacity-100')} />
      </span>
    </label>
  );
}
