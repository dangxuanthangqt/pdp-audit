import type { InputHTMLAttributes } from 'react';
import { cn } from '@/lib/ui/cn';

export const controlClasses =
  'min-h-11 w-full rounded-control border border-input bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground disabled:opacity-50';

/** Text input. Always pair with a visible <label> (placeholder is a hint, not a label). */
export function Input({ className, type = 'text', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input type={type} className={cn(controlClasses, className)} {...props} />;
}
