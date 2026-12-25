'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

export interface AvatarProps {
  photoUrl?: string | null;
  firstName: string;
  lastName: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-8 w-8 text-[14px]',
  md: 'h-11 w-11 text-[15px]',
  lg: 'h-16 w-16 text-[21px]',
  xl: 'h-24 w-24 text-[30px]',
} as const;

// Members without a photo (most of the congregation, early on) still need a
// legible identity marker in lists and cards — initials-on-navy is the
// fallback, not a broken-image icon. Profile photos are private, short-lived
// links, so they load straight from storage (not through the image optimiser,
// which would keep copies) and fall back to initials if a link has expired.
export function Avatar({ photoUrl, firstName, lastName, size = 'md', className }: AvatarProps) {
  const initials = `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase();
  const [failed, setFailed] = useState<string | null>(null);

  if (photoUrl && failed !== photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photoUrl}
        alt={`${firstName} ${lastName}`}
        width={96}
        height={96}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(photoUrl)}
        className={cn('shrink-0 rounded-full object-cover', SIZE_CLASSES[size], className)}
      />
    );
  }

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-navy font-semibold text-white',
        SIZE_CLASSES[size],
        className,
      )}
      aria-label={`${firstName} ${lastName}`}
    >
      {initials}
    </div>
  );
}
