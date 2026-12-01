import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/ui/cn';

/**
 * Placeholder block for content that loads for more than ~1s (components/loading.md): the shape of the real block, a faint
 * foreground/5 fill (visible on card and page alike), 12px radius; pass `rounded-full` for text lines. Pulse is off under
 * reduced motion. Hidden from screen readers: the loading region carries aria-busy + an sr-only sentence.
 */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-xl bg-foreground/5 motion-reduce:animate-none', className)} {...props} />;
}
