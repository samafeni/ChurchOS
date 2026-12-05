'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

const SECTIONS: { href: string; label: string; roles?: string[] }[] = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/people', label: 'People' },
  { href: '/admin/families', label: 'Families' },
  { href: '/admin/gifts', label: 'Gift check' },
  { href: '/admin/teams', label: 'Teams' },
  { href: '/admin/training', label: 'Training' },
  { href: '/admin/events', label: 'Events' },
  { href: '/admin/sermons', label: 'Sermons' },
  { href: '/admin/prayer', label: 'Prayer' },
  { href: '/admin/appointments', label: 'Appointments' },
  { href: '/admin/testimonies', label: 'Testimonies' },
  { href: '/admin/certificates', label: 'Certificates' },
  { href: '/admin/giving', label: 'Giving', roles: ['FINANCE_ADMIN', 'SUPER_ADMIN'] },
  { href: '/admin/communications', label: 'Communications' },
  { href: '/admin/feedback', label: 'Feedback' },
  { href: '/admin/referrals', label: 'Referrals' },
  { href: '/admin/reports', label: 'Reports' },
  { href: '/admin/settings', label: 'Settings' },
];

export function AdminHeader() {
  const { logout, person } = useAuth();
  const pathname = usePathname();
  const ROLE_LABELS: Record<string, string> = {
    SUPER_ADMIN: 'Super Admin',
    MINISTER_IN_CHARGE: 'Minister in charge',
    ADMIN: 'Administrator',
    FINANCE_ADMIN: 'Finance admin',
  };
  // Show the highest role held, not whichever was granted first.
  const roleLabel =
    ['SUPER_ADMIN', 'MINISTER_IN_CHARGE', 'ADMIN', 'FINANCE_ADMIN'].filter((r) => person?.roles.includes(r as never)).map((r) => ROLE_LABELS[r])[0] ??
    'Administrator';

  return (
    <header className="border-b border-ink/10 bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/admin" className="font-display text-lg font-semibold text-navy">
          RCCG Carlisle Prayer Chapel — Admin
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden text-right leading-tight sm:block">
            <span className="block text-[15px] font-medium text-midnight">{person?.email}</span>
            <span className="mt-0.5 inline-block rounded-md bg-brass/15 px-2 py-0.5 text-[13px] font-semibold uppercase tracking-[0.08em] text-brass-dark">{roleLabel}</span>
          </span>
          <Link href="/portal" className="text-[15px] font-medium text-ink-soft hover:text-navy">My portal</Link>
          <Button intent="ghost" size="sm" onClick={logout}>
            Log out
          </Button>
        </div>
      </div>
      <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6 lg:px-8" aria-label="Admin">
        {SECTIONS.filter((s) => !s.roles || s.roles.some((r) => person?.roles.includes(r as never))).map((section) => {
          const isActive = pathname === section.href;
          return (
            <Link
              key={section.href}
              href={section.href}
              className={cn(
                'whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium',
                isActive ? 'bg-navy-50 text-navy' : 'text-ink-soft hover:bg-navy-50 hover:text-navy',
              )}
            >
              {section.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
