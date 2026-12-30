'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

// Signs people out when the portal or admin area is left open and unused, like
// a banking app: after a quiet spell a box asks "Are you still there?" and, with
// no answer within the countdown, signs them out. Activity in any tab counts.
const STAFF = ['SUPER_ADMIN', 'MINISTER_IN_CHARGE', 'ADMIN', 'FINANCE_ADMIN'];
export const IDLE_MINUTES = { staff: 10, member: 15 };
export const COUNTDOWN_SECONDS = 15;
const KEY = 'churchos.lastActive';
const OUT = 'churchos.signedOut';

const now = () => Date.now();
const read = (k: string) => {
  try {
    return Number(localStorage.getItem(k) || 0);
  } catch {
    return 0;
  }
};
const write = (k: string, v: number) => {
  try {
    localStorage.setItem(k, String(v));
  } catch {
    /* private mode */
  }
};

export function IdleGuard() {
  const { person, logout } = useAuth();
  const pathname = usePathname();
  const idleMs = (person?.roles?.some((r) => STAFF.includes(r)) ? IDLE_MINUTES.staff : IDLE_MINUTES.member) * 60_000;
  const [left, setLeft] = useState<number | null>(null); // seconds left while the box is open
  const last = useRef(now());
  const signingOut = useRef(false);

  const signOut = useCallback(async () => {
    if (signingOut.current) return;
    signingOut.current = true;
    write(OUT, now());
    setLeft(null);
    await logout({ to: `/login?reason=idle&next=${encodeURIComponent(pathname || '/portal')}` });
  }, [logout, pathname]);

  const stillHere = useCallback(() => {
    last.current = now();
    write(KEY, last.current);
    setLeft(null);
  }, []);

  // Record activity (throttled), unless the box is already showing.
  useEffect(() => {
    if (!person) return;
    // Coming back to an app that was left (or closed) long enough ago: sign out.
    const before = read(KEY);
    if (before && now() - before >= idleMs + COUNTDOWN_SECONDS * 1000) {
      void signOut();
      return;
    }
    last.current = before || now();
    write(KEY, last.current);
    let t = 0;
    const active = () => {
      if (left !== null) return;
      const n = now();
      if (n - t < 5_000) return;
      t = n;
      last.current = n;
      write(KEY, n);
    };
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'];
    events.forEach((e) => window.addEventListener(e, active, { passive: true }));
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) {
        last.current = Math.max(last.current, Number(e.newValue || 0));
        setLeft(null);
      }
      if (e.key === OUT && !signingOut.current) void signOut();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      events.forEach((e) => window.removeEventListener(e, active));
      window.removeEventListener('storage', onStorage);
    };
  }, [person, left, signOut, idleMs]);

  // Check once a second (and straight away when the app comes back to the
  // front, since phones pause timers in the background).
  useEffect(() => {
    if (!person) return;
    const tick = () => {
      const quiet = now() - Math.max(last.current, read(KEY));
      if (quiet >= idleMs + COUNTDOWN_SECONDS * 1000) return void signOut();
      if (quiet >= idleMs) setLeft(Math.max(0, Math.ceil((idleMs + COUNTDOWN_SECONDS * 1000 - quiet) / 1000)));
    };
    const id = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [person, idleMs, signOut]);

  if (!person || left === null) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-midnight/60 p-4" role="alertdialog" aria-modal="true" aria-labelledby="idle-title" aria-describedby="idle-body">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">
        <ShieldAlert className="mx-auto h-10 w-10 text-brass" aria-hidden />
        <h2 id="idle-title" className="mt-3 font-display text-xl font-semibold text-ink">Are you still there?</h2>
        <p id="idle-body" className="mt-2 text-[15px] text-ink-soft">
          For your security, you&apos;ll be signed out in <strong className="text-ink" aria-live="assertive">{left}</strong> second{left === 1 ? '' : 's'}.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <button type="button" autoFocus onClick={stillHere} className="h-12 rounded-xl bg-navy text-[16px] font-semibold text-white hover:bg-navy/90">I&apos;m still here</button>
          <button type="button" onClick={() => void signOut()} className="h-11 rounded-xl text-[15px] font-medium text-ink-soft hover:bg-ink/5">Sign out now</button>
        </div>
      </div>
    </div>
  );
}

/**
 * On the public website, someone who is signed in (the middleware's hint
 * cookie) is still using the church app: their taps and scrolls count as
 * activity, so moving between the website and the portal doesn't sign them
 * out. Time with no activity anywhere still counts towards the limit.
 */
export function WebsiteActivity() {
  useEffect(() => {
    if (!/(?:^|;\s*)signedIn=1/.test(document.cookie)) return;
    let t = 0;
    const active = () => {
      const n = now();
      if (n - t < 5_000) return;
      t = n;
      // Only while the session is still within the limit; otherwise the portal signs them out as usual.
      const before = read(KEY);
      if (!before || n - before < IDLE_MINUTES.staff * 60_000) write(KEY, n);
    };
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'];
    events.forEach((e) => window.addEventListener(e, active, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, active));
  }, []);
  return null;
}

