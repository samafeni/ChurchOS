import Image from 'next/image';
import { cn } from '@/lib/utils';

export interface AvatarProps {
  photoUrl?: string | null;
  firstName: string;
  lastName: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-8 w-8 text-[14px]',
  md: 'h-11 w-11 text-[15px]',
  lg: 'h-16 w-16 text-[21px]',
} as const;

// Members without a photo (most of the congregation, early on) still need a
// legible identity marker in lists and cards — initials-on-navy is the
// fallback, not a broken-image icon.
export function Avatar({ photoUrl, firstName, lastName, size = 'md', className }: AvatarProps) {
  const initials = `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase();

  if (photoUrl) {
    return (
      <Image
        src={photoUrl}
        alt={`${firstName} ${lastName}`}
        width={64}
        height={64}
        unoptimized
        className={cn('max-w-none shrink-0 rounded-full object-cover', SIZE_CLASSES[size], className)}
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
