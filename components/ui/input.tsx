import type { InputHTMLAttributes } from 'react';
import { cn } from '@/lib/ui/cn';

// evon:ui-ux input (components/input.md): always a white surface, 44px on touch / 40px from md, 16px text on narrow screens
// (no iOS zoom, R8) and 14px from md. Border is --border-control (3.43:1, the project needs WCAG AA: P3), focus = neutral
// border + faint 2px ring (I13). Invalid (`aria-invalid`): red border, red glow only while focused. Shared with Select.
export const controlClasses = cn(
  'h-11 w-full rounded-xl border border-border-control bg-surface px-4 text-base text-foreground md:h-10 md:text-sm',
  'outline-hidden transition-colors placeholder:text-muted-foreground',
  'focus:border-focus focus:ring-2 focus:ring-focus',
  'aria-invalid:border-error aria-invalid:focus:ring-error-ring',
  'disabled:cursor-not-allowed disabled:opacity-50',
);

/** Text input. Always pair with a visible <label> (placeholder is a hint, not a label). */
export function Input({ className, type = 'text', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input type={type} className={cn(controlClasses, className)} {...props} />;
}
