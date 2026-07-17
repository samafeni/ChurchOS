import { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

// Mobile-first: padding starts tight and only grows at larger breakpoints,
// per the spec's "smallest screen first" rule — never the other way round.
export function Container({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8', className)} {...props} />;
}
