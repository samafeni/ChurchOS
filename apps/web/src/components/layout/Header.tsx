'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Logo } from './Logo';


export interface NavLink {
  href: string;
  label: string;
}

export interface HeaderProps {
  homeHref?: string;
  links: NavLink[];
  action?: ReactNode;
}

// On the homepage the header floats over the full-bleed hero photo; on every
// other page it sits on solid navy. Below `md` the links fold into a menu
// panel (BottomNav still carries the four primary destinations); Sign in
// and Give stay visible beside the menu button.
export function Header({ homeHref = '/', links, action }: HeaderProps) {
  const pathname = usePathname();
  const overlay = pathname === homeHref;
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className={cn('z-50 w-full text-ivory', overlay ? 'absolute inset-x-0 top-0' : 'relative bg-midnight')}>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 md:px-8 md:py-5">
        <Link href={homeHref} className="flex items-center gap-3 text-ivory no-underline">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-7 text-[16px] font-medium lg:flex" aria-label="Main">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? 'page' : undefined}
              className={cn('text-ivory/90 hover:text-ivory', pathname === link.href && 'text-brass-light')}
            >
              {link.label}
            </Link>
          ))}
          <span aria-hidden className="h-[18px] w-px bg-ivory/35" />
          <Link href="/login" className="text-ivory/90 hover:text-ivory">
            Sign in
          </Link>
          {action}
        </nav>

        <div className="flex items-center gap-2 lg:hidden">
          {/* Sign in stays visible on phones, beside Give. */}
          <Link href="/login" className="whitespace-nowrap rounded-full border border-ivory/40 px-3.5 py-2 text-[15px] font-medium text-ivory hover:bg-ivory/10">
            Sign in
          </Link>
          {action}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="flex h-11 w-11 flex-col items-center justify-center gap-1.5 rounded-full border border-ivory/35"
          >
            <span className={cn('block h-[1.5px] w-5 bg-ivory transition', open && 'translate-y-[3.75px] rotate-45')} />
            <span className={cn('block h-[1.5px] w-5 bg-ivory transition', open && '-translate-y-[3.75px] -rotate-45')} />
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-menu" aria-label="Main" className="mx-4 mb-4 rounded-2xl bg-midnight-ink/95 p-2 shadow-2xl backdrop-blur lg:hidden">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="block rounded-xl px-4 py-3.5 text-[18px] text-ivory hover:bg-ivory/10">
              {link.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
