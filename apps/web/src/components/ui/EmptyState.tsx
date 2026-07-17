import type { ReactNode } from 'react';

export interface EmptyStateProps {
  // Rendered element, e.g. `<Heart className="h-8 w-8" />` — see the note on
  // BottomNav's NavItem.icon for why icon props take an element, not a
  // component reference.
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-ink/15 px-6 py-12 text-center">
      {icon}
      <p className="font-display text-lg font-medium text-ink">{title}</p>
      {description && <p className="max-w-sm text-sm text-ink-soft">{description}</p>}
      {action}
    </div>
  );
}
