import { HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import type { PastoralStatus } from '@churchos/shared-types';

const badgeVariants = cva('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[14px] font-medium', {
  variants: {
    tone: {
      neutral: 'bg-ink/5 text-ink-soft',
      navy: 'bg-navy-50 text-navy-700',
      green: 'bg-green-50 text-green-700',
      gold: 'bg-gold-50 text-gold-700',
      red: 'bg-red-50 text-red-700',
    },
  },
  defaultVariants: {
    tone: 'neutral',
  },
});

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

// Mirrors the pastoral-status legend in spec §11.3 exactly — same four
// states, same colour meaning, just rendered as a dot + label instead of
// an emoji so it reads consistently across platforms/screen readers.
const PASTORAL_STATUS_CONFIG: Record<PastoralStatus, { label: string; tone: BadgeProps['tone'] }> = {
  ENGAGED: { label: 'Engaged', tone: 'green' },
  NEW: { label: 'New', tone: 'neutral' },
  NEEDS_ATTENTION: { label: 'Needs Attention', tone: 'gold' },
  AT_RISK: { label: 'At Risk', tone: 'red' },
};

export function PastoralStatusBadge({ status }: { status: PastoralStatus }) {
  const { label, tone } = PASTORAL_STATUS_CONFIG[status];
  return (
    <Badge tone={tone}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {label}
    </Badge>
  );
}
