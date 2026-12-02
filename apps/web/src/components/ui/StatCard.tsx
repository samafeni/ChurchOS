import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Card } from './Card';

export interface StatCardProps {
  label: string;
  value: string | number;
  // Rendered element, e.g. `<Users className="h-5 w-5" />` — see the note
  // on BottomNav's NavItem.icon for why every icon prop in this library
  // takes an element rather than a component reference.
  icon?: ReactNode;
  tone?: 'neutral' | 'green' | 'gold' | 'red';
  className?: string;
}

const TONE_CLASSES = {
  neutral: 'bg-navy-50 text-navy-700',
  green: 'bg-green-50 text-green-700',
  gold: 'bg-gold-50 text-gold-700',
  red: 'bg-red-50 text-red-700',
} as const;

// The admin dashboard's four metric rows (spec §11.2) are all built from
// this one tile — same shape whether it's "Total Members" or "Urgent Flags",
// just a different tone for at-a-glance severity.
export function StatCard({ label, value, icon, tone = 'neutral', className }: StatCardProps) {
  return (
    <Card className={cn('flex items-center gap-4 p-4', className)}>
      {icon && (
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-md', TONE_CLASSES[tone])}>
          {icon}
        </div>
      )}
      <div>
        <p className="font-display text-2xl font-semibold text-ink">{value}</p>
        <p className="text-[15px] text-ink-soft">{label}</p>
      </div>
    </Card>
  );
}
