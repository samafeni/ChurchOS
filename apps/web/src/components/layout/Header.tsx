'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface NavLink {
  href: string;
  label: string;
}

export interface HeaderProps {
  homeHref?: string;
  links: NavLink[];
  action?: ReactNode;
}

// Desktop nav — on mobile, BottomNav carries primary navigation instead, so
// this collapses to just the wordmark below `md`. No hamburger/drawer: the
// spec's mobile pattern is the bottom bar, not a hidden side menu.
export function Header({ homeHref = '/', links, action }: HeaderProps) {
  const pathname = usePathname();

  return (
    <header className="border-b border-ink/10 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href={homeHref} className="font-display text-lg font-semibold text-navy">
          RCCG Carlisle
        </Link>

        <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
          {links.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn('text-sm font-medium', isActive ? 'text-navy' : 'text-ink-soft hover:text-navy')}
                aria-current={isActive ? 'page' : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {action}
      </div>
    </header>
  );
}
