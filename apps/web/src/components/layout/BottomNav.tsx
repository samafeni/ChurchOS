'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface NavItem {
  href: string;
  label: string;
  // A rendered element (e.g. `<Users className="h-5 w-5" />`), not a
  // component reference — this list gets passed into a Client Component
  // from Server Component layouts, and bare function references (icon
  // components) can't cross that boundary, only React elements can.
  icon: ReactNode;
}

// "App-like — bottom navigation bar on mobile" (spec §2.3). Deliberately
// takes its item list as a prop rather than hardcoding one nav — the
// public site, member portal, and admin portal each need a different set
// (this gets wired up when those layouts are actually built in Phases
// 8/10/11), but they all share this one component and its behaviour.
export function BottomNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-ivory-line bg-ivory/95 backdrop-blur pb-[env(safe-area-inset-bottom)] md:hidden"
      aria-label="Primary"
    >
      {items.map((item) => {
        const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex flex-1 flex-col items-center gap-1 py-2.5 text-[13px] font-medium',
              isActive ? 'text-midnight' : 'text-[#7A7E8C]',
            )}
            aria-current={isActive ? 'page' : undefined}
          >
            {item.icon}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
