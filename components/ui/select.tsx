import type { SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/ui/cn';
import { controlClasses } from './input';

/**
 * Native select, styled closed like the input (components/choice-controls.md "Select": same height, border, radius; chevron
 * on the right, `pr-10`). Kept native on purpose: the project already has it and full keyboard + screen-reader support comes
 * free. The skill's custom listbox for desktop is a later, separate change (it would alter the onChange contract).
 */
export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(controlClasses, 'select-chevron cursor-pointer pr-10', className)} {...props}>
      {children}
    </select>
  );
}
