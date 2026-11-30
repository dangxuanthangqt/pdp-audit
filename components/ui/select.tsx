import type { SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/ui/cn';
import { controlClasses } from './input';

/** Native select: full keyboard + screen-reader support for free, no custom listbox to get wrong. */
export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(controlClasses, 'pr-8', className)} {...props}>
      {children}
    </select>
  );
}
