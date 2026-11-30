import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/ui/cn';

/** Placeholder block for content that loads for more than ~1s. Pulse is disabled under reduced motion. */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-control bg-muted motion-reduce:animate-none', className)} {...props} />;
}
