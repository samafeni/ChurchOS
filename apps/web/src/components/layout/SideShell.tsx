'use client';

import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, Globe, LayoutDashboard, LogOut, Menu, UserRound, X } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ADMIN_NAV, allowed, NavGroup } from '@/lib/admin-nav';
import { useMinistryNames } from '@/lib/ministry-names';
import { PORTAL_NAV } from '@/lib/portal-nav';
import { useAppInstall } from '@/lib/app-install';
import Image from 'next/image';
import { Avatar } from '@/components/ui';
import { CommandSearch, SearchEntry } from '@/components/search/CommandSearch';
import { ChatWidget } from '@/components/assistant/ChatWidget';
import { cn } from '@/lib/utils';
import { church } from '@churchos/church-config';

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  MINISTER_IN_CHARGE: 'Minister in charge',
  ADMIN: 'Administrator',
  FINANCE_ADMIN: 'Finance admin',
};

const pathOf = (href: string) => href.split(/[?#]/)[0];

const STAFF = ['SUPER_ADMIN', 'MINISTER_IN_CHARGE', 'ADMIN', 'FINANCE_ADMIN'];

// The layout for both the admin area and the member portal: a grouped menu
// down the left (a slide-out drawer on phones), with search, the signed-in
// account and log out along the top.
export function AdminShell({ children }: { children: ReactNode }) {
  return <SideShell area="admin">{children}</SideShell>;
}
export function PortalShell({ children }: { children: ReactNode }) {
  return <SideShell area="portal">{children}</SideShell>;
}

function SideShell({ children, area }: { children: ReactNode; area: 'admin' | 'portal' }) {
  const { logout, person, profile } = useAuth();
  const home = area === 'admin' ? '/admin' : '/portal';
  const { portalFetch } = usePortalApi();
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const roles = person?.roles as readonly string[] | undefined;

  const names = useMinistryNames();
  // Worker tools (attendance, service checks) only for people whose department needs them.
  const [duties, setDuties] = useState<Record<string, boolean> | null>(null);
  const needsDuties = area === 'portal' && Boolean(roles?.some((r) => r === 'WORKER' || STAFF.includes(r)));
  useEffect(() => {
    if (!needsDuties) return;
    portalFetch<Record<string, boolean>>('/me/duties').then(setDuties).catch(() => setDuties(null));
  }, [needsDuties, portalFetch]);
  const groups = useMemo(
    () =>
      (area === 'admin' ? ADMIN_NAV : PORTAL_NAV).filter((g) => allowed(g.roles, roles))
        .map((g) => ({ ...g, links: g.links?.filter((l) => allowed(l.roles, roles) && (!l.duty || Boolean(duties?.[l.duty]))).map((l) => (l.nameKey ? { ...l, label: names[l.nameKey] } : l)) }))
        .filter((g) => g.href || g.links?.length),
    [roles, area, names, duties],
  );

  const entries: SearchEntry[] = useMemo(
    () =>
      groups.flatMap((g) =>
        g.href ? [{ label: g.label, href: g.href, group: area === 'admin' ? 'Admin' : 'My portal' }] : (g.links ?? []).map((l) => ({ label: l.label, href: l.href, group: g.label, keywords: l.keywords })),
      ),
    [groups],
  );

  const searchPeople = useCallback(
    (q: string) =>
      portalFetch<{ data: { id: string; firstName: string; lastName: string; email: string | null }[] }>(`/people?limit=5&q=${encodeURIComponent(q)}`).then((r) => r.data ?? []),
    [portalFetch],
  );

  useEffect(() => setDrawer(false), [pathname]);
  useEffect(() => {
    if (!drawer) return;
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [drawer]);

  const roleLabel = ['SUPER_ADMIN', 'MINISTER_IN_CHARGE', 'ADMIN', 'FINANCE_ADMIN'].filter((r) => roles?.includes(r)).map((r) => ROLE_LABELS[r])[0] ?? 'Administrator';

  const isStaff = roles?.some((r) => STAFF.includes(r)) ?? false;
  const nav = <SideNav groups={groups} pathname={pathname} home={home} storeKey={`churchos.${area}.openGroups`} />;
  const inApp = useAppInstall().installed;
  const brand = <Brand home={home} label={area === 'admin' ? 'Admin' : 'My portal'} />;

  return (
    <div className="min-h-screen bg-paper lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 print:!hidden shrink-0 flex-col overflow-y-auto bg-midnight text-ivory lg:flex">
        {brand}
        {nav}
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-[80] lg:hidden" role="dialog" aria-label="Menu">
          <div className="absolute inset-0 bg-midnight/50" onClick={() => setDrawer(false)} />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto bg-midnight text-ivory shadow-2xl">
            <div className="flex items-center justify-between pr-3">
              {brand}
              <button type="button" onClick={() => setDrawer(false)} aria-label="Close menu" className="rounded-lg p-2 hover:bg-white/10">
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      )}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-40 print:hidden border-b border-ink/10 bg-white/95 backdrop-blur">
          {/* In the installed church app (phones), the church's lockup sits at the top (not on the website). */}
          {inApp && (
            <Link href={home} className="flex justify-center border-b border-ink/5 bg-white px-4 pb-2 pt-[max(env(safe-area-inset-top),0.5rem)] lg:hidden" aria-label={church.app.name}>
              <Image src={`/app/${church.id}/lockup.png`} alt={church.app.lockup.alt} width={church.app.lockup.width} height={church.app.lockup.height} className="h-10 w-auto" priority />
            </Link>
          )}
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button type="button" onClick={() => setDrawer(true)} aria-label="Open menu" className="rounded-lg p-2 text-midnight hover:bg-ivory lg:hidden">
              <Menu className="h-6 w-6" aria-hidden />
            </button>
            <CommandSearch
              entries={entries}
              searchPeople={area === 'admin' ? searchPeople : undefined}
              placeholder={area === 'admin' ? 'Search pages, actions or people' : 'Search my portal'}
              className="min-w-0 sm:w-80"
            />
            <div className="ml-auto flex items-center gap-3">
              {area === 'admin' ? (
                <span className="hidden text-right leading-tight md:block">
                  <span className="block text-[15px] font-medium text-midnight">{person?.email}</span>
                  <span className="mt-0.5 inline-block rounded-md bg-brass/15 px-2 py-0.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-brass-dark">{roleLabel}</span>
                </span>
              ) : (
                profile && (
                  <span className="hidden items-center gap-2 md:flex">
                    <Avatar firstName={profile.firstName} lastName={profile.lastName} photoUrl={profile.photoUrl} size="sm" />
                    <span className="text-[15px] font-medium text-midnight">{profile.firstName}</span>
                  </span>
                )
              )}
              {/* Back to the public website without signing out. */}
              <Link href="/" className="flex items-center gap-1.5 rounded-lg px-2 py-2 text-[15px] font-medium text-ink-soft hover:bg-ivory hover:text-navy" aria-label="Website">
                <Globe className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">Website</span>
              </Link>
              {area === 'admin' ? (
                <Link href="/portal" className="flex items-center gap-1.5 rounded-lg px-2 py-2 text-[15px] font-medium text-ink-soft hover:bg-ivory hover:text-navy">
                  <UserRound className="h-4 w-4" aria-hidden />
                  <span className="hidden sm:inline">My portal</span>
                </Link>
              ) : (
                isStaff && (
                  <Link href="/admin" className="flex items-center gap-1.5 rounded-lg bg-midnight px-3 py-2 text-[15px] font-semibold text-ivory hover:bg-midnight-deep">
                    <LayoutDashboard className="h-4 w-4" aria-hidden />
                    <span className="hidden sm:inline">Admin</span>
                  </Link>
                )
              )}
              <button type="button" onClick={() => void logout()} className="flex items-center gap-1.5 rounded-lg px-2 py-2 text-[15px] font-medium text-ink-soft hover:bg-ivory hover:text-navy">
                <LogOut className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">Log out</span>
              </button>
            </div>
          </div>
        </header>
        {children}
        {/* The church chat follows signed-in members into the portal and Admin. */}
        <ChatWidget aboveBottomNav={false} />
      </div>
    </div>
  );
}

function Brand({ home, label }: { home: string; label: string }) {
  return (
    <Link href={home} className="block px-5 py-5 leading-tight">
      <span className="block font-display text-[17px] font-semibold uppercase tracking-[0.12em] text-ivory">{church.menuLines[0]}</span>
      <span className="block font-display text-[15px] uppercase tracking-[0.12em] text-brass">{church.menuLines[1]}</span>
      <span className="mt-1 block text-[12px] font-semibold uppercase tracking-[0.16em] text-ivory/50">{label}</span>
    </Link>
  );
}

function SideNav({ groups, pathname, home, storeKey }: { groups: NavGroup[]; pathname: string; home: string; storeKey: string }) {
  const STORE_KEY = storeKey;
  const isActive = (href: string) => (pathOf(href) === home ? pathname === home : pathname === pathOf(href) || pathname.startsWith(`${pathOf(href)}/`));
  const holdsActive = (g: NavGroup) => (g.links ?? []).some((l) => isActive(l.href));

  const [open, setOpen] = useState<string[]>([]);
  useEffect(() => {
    let saved: string[] = [];
    try {
      saved = JSON.parse(window.localStorage.getItem(STORE_KEY) ?? '[]');
    } catch {
      saved = [];
    }
    const current = groups.filter(holdsActive).map((g) => g.label);
    setOpen([...new Set([...saved, ...current])]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  function toggle(label: string) {
    setOpen((cur) => {
      const next = cur.includes(label) ? cur.filter((l) => l !== label) : [...cur, label];
      try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable: menu still works */
      }
      return next;
    });
  }

  // Within a group only the most specific matching link is highlighted,
  // so "Add a person" doesn't also light up "All people".
  const activeHref = (links: { href: string }[]) => {
    const exact = links.find((l) => l.href === pathname + (typeof window !== 'undefined' ? window.location.search : ''));
    if (exact) return exact.href;
    const matches = links.filter((l) => !/[?#]/.test(l.href) && isActive(l.href)).sort((a, b) => b.href.length - a.href.length);
    return matches[0]?.href;
  };

  return (
    <nav aria-label="Admin" className="flex flex-col gap-1 px-3 pb-6">
      {groups.map((g) => {
        const Icon = g.icon;
        if (g.href) {
          const active = isActive(g.href);
          return (
            <Link key={g.label} href={g.href} className={cn(itemClass, active ? activeClass : idleClass)} aria-current={active ? 'page' : undefined}>
              <Icon className="h-5 w-5 shrink-0" aria-hidden />
              {g.label}
            </Link>
          );
        }
        const expanded = open.includes(g.label);
        const current = activeHref(g.links ?? []);
        return (
          <div key={g.label}>
            <button type="button" onClick={() => toggle(g.label)} aria-expanded={expanded} className={cn(itemClass, 'w-full', holdsActive(g) ? 'text-white' : idleClass)}>
              <Icon className="h-5 w-5 shrink-0" aria-hidden />
              <span className="flex-1 text-left">{g.label}</span>
              <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} aria-hidden />
            </button>
            {expanded && (
              <ul className="mb-1 ml-5 mt-0.5 flex flex-col border-l border-white/10 pl-3">
                {(g.links ?? []).map((l) => {
                  const active = l.href === current;
                  return (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        aria-current={active ? 'page' : undefined}
                        className={cn('block rounded-lg px-3 py-1.5 text-[15px]', active ? 'bg-white/10 font-semibold text-white' : 'text-ivory/70 hover:bg-white/5 hover:text-white')}
                      >
                        {l.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}

const itemClass = 'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium';
const activeClass = 'bg-white/10 text-white';
const idleClass = 'text-ivory/80 hover:bg-white/5 hover:text-white';
