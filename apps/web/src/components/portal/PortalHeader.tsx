'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Avatar, Button } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';
import { CommandSearch, SearchEntry } from '@/components/search/CommandSearch';

const PORTAL_KEYWORDS: Record<string, string> = {
  '/portal/profile': 'my details phone address household family partner children edit',
  '/portal/training': 'courses foundation class baptism class learn',
  '/portal/certificates': 'certificate download pdf',
  '/portal/teams': 'ministry department volunteer',
  '/portal/sermons': 'watch video messages',
  '/portal/give': 'tithe offering donate giving stewardship gift aid',
  '/portal/prayer': 'prayer request pray',
  '/portal/testimony': 'share testimony praise report',
  '/portal/notifications': 'messages alerts inbox',
  '/portal/referrals': 'invite friends share',
  '/portal/settings': 'email preferences notifications download my data two-step password',
};

const SECTIONS = [
  { href: '/portal', label: 'Dashboard' },
  { href: '/portal/profile', label: 'Profile' },
  { href: '/portal/training', label: 'Training' },
  { href: '/portal/certificates', label: 'Certificates' },
  { href: '/portal/teams', label: 'Teams' },
  { href: '/portal/sermons', label: 'Sermons' },
  { href: '/portal/give', label: 'Give' },
  { href: '/portal/prayer', label: 'Prayer' },
  { href: '/portal/testimony', label: 'Testimony' },
  { href: '/portal/notifications', label: 'Notifications' },
  { href: '/portal/referrals', label: 'Referrals' },
  { href: '/portal/settings', label: 'Settings' },
];

export function PortalHeader() {
  const { profile, person, logout } = useAuth();
  const pathname = usePathname();
  // Protocol team (workers) and admins also see the Sunday gift check.
  const canCheckGifts = person?.roles.some((r) => ['WORKER', 'ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN'].includes(r)) ?? false;
  const isStaff = person?.roles.some((r) => ['SUPER_ADMIN', 'MINISTER_IN_CHARGE', 'ADMIN', 'FINANCE_ADMIN'].includes(r)) ?? false;
  const sections = canCheckGifts ? [...SECTIONS, { href: '/portal/gift-check', label: 'Gift check' }] : SECTIONS;
  const searchEntries: SearchEntry[] = [
    ...sections.map((s) => ({ label: s.label, href: s.href, group: 'My portal', keywords: PORTAL_KEYWORDS[s.href] })),
    ...(isStaff ? [{ label: 'Admin dashboard', href: '/admin', group: 'Staff' }] : []),
  ];

  return (
    <header className="border-b border-ink/10 bg-white print:hidden">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/portal" className="font-display text-lg font-semibold text-navy">
          RCCG Carlisle Prayer Chapel
        </Link>
        <div className="flex items-center gap-3">
          <CommandSearch entries={searchEntries} placeholder="Search" />
          {isStaff && (
            <Link href="/admin" className="rounded-[10px] bg-midnight px-4 py-2 text-[15px] font-semibold text-ivory hover:bg-midnight-deep">
              Admin dashboard
            </Link>
          )}
          {profile && <Avatar firstName={profile.firstName} lastName={profile.lastName} photoUrl={profile.photoUrl} size="sm" />}
          <Button intent="ghost" size="sm" onClick={logout}>
            Log out
          </Button>
        </div>
      </div>
      <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6 lg:px-8" aria-label="Portal">
        {sections.map((section) => {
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
