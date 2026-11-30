'use client';

import { useEffect, useRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/ui/cn';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  /** Mixed state (some but not all rows selected). */
  indeterminate?: boolean;
  /** Required: checkboxes have no visible text, so the accessible name is explicit. */
  'aria-label': string;
}

/** Native checkbox inside a 44px label hit area (the visual box stays 18px). */
export function Checkbox({ indeterminate = false, className, ...props }: CheckboxProps) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <label className="inline-flex size-11 cursor-pointer items-center justify-center">
      <input
        ref={ref}
        type="checkbox"
        className={cn('size-[18px] cursor-pointer accent-primary', className)}
        {...props}
      />
    </label>
  );
}
