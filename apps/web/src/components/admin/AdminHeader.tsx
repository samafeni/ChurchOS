'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

const SECTIONS = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/people', label: 'People' },
  { href: '/admin/families', label: 'Families' },
  { href: '/admin/gifts', label: 'Gift check' },
  { href: '/admin/teams', label: 'Teams' },
  { href: '/admin/training', label: 'Training' },
  { href: '/admin/events', label: 'Events' },
  { href: '/admin/sermons', label: 'Sermons' },
  { href: '/admin/prayer', label: 'Prayer' },
  { href: '/admin/testimonies', label: 'Testimonies' },
  { href: '/admin/certificates', label: 'Certificates' },
  { href: '/admin/giving', label: 'Giving' },
  { href: '/admin/communications', label: 'Communications' },
  { href: '/admin/feedback', label: 'Feedback' },
  { href: '/admin/referrals', label: 'Referrals' },
  { href: '/admin/reports', label: 'Reports' },
  { href: '/admin/settings', label: 'Settings' },
];

export function AdminHeader() {
  const { logout } = useAuth();
  const pathname = usePathname();

  return (
    <header className="border-b border-ink/10 bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/admin" className="font-display text-lg font-semibold text-navy">
          RCCG Carlisle — Admin
        </Link>
        <Button intent="ghost" size="sm" onClick={logout}>
          Log out
        </Button>
      </div>
      <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6 lg:px-8" aria-label="Admin">
        {SECTIONS.map((section) => {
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
