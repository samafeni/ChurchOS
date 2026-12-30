'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

type Left = { days: number; hours: number; minutes: number; seconds: number; totalMs: number };

function timeRemaining(target: string): Left | null {
  const diffMs = new Date(target).getTime() - Date.now();
  if (diffMs <= 0) return null;
  return {
    days: Math.floor(diffMs / 86_400_000),
    hours: Math.floor((diffMs % 86_400_000) / 3_600_000),
    minutes: Math.floor((diffMs % 3_600_000) / 60_000),
    seconds: Math.floor((diffMs % 60_000) / 1000),
    totalMs: diffMs,
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

function useCountdown(startsAt: string) {
  const [left, setLeft] = useState(() => timeRemaining(startsAt));
  useEffect(() => {
    const t = setInterval(() => setLeft(timeRemaining(startsAt)), 1000);
    return () => clearInterval(t);
  }, [startsAt]);
  return left;
}

/** "Happening now" with a live dot, once the event has started. */
function Live({ dark }: { dark?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.12em]', dark ? 'text-ivory' : 'text-midnight')}>
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-60 motion-reduce:hidden" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
      </span>
      Happening now
    </span>
  );
}

/**
 * Live countdown to an event, ticking every second (client-side only; the
 * first paint shows the server's value so nothing jumps while it loads).
 * - "tiles" (event cards): four small dark tiles, days to seconds; "Today"
 *   on the day, and the tiles glow in the last hour.
 * - "rings" (next event, event page): large rings that empty as the time
 *   runs down, like a clock face.
 */
export function Countdown({ startsAt, variant = 'tiles', dark }: { startsAt: string; variant?: 'tiles' | 'rings'; dark?: boolean }) {
  const left = useCountdown(startsAt);
  if (!left) return <Live dark={dark} />;
  return variant === 'rings' ? <Rings left={left} dark={dark} /> : <Tiles left={left} startsAt={startsAt} />;
}

const ukDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(d);

function Tiles({ left, startsAt }: { left: Left; startsAt: string }) {
  const soon = left.totalMs < 3_600_000;
  // "Today" means the same calendar day in the UK, not just "within 24 hours".
  const today = ukDay(new Date(startsAt)) === ukDay(new Date());
  const tomorrow = !today && ukDay(new Date(startsAt)) === ukDay(new Date(Date.now() + 86_400_000));
  const units: [string, number][] = [
    ['days', left.days],
    ['hrs', left.hours],
    ['min', left.minutes],
    ['sec', left.seconds],
  ];
  return (
    <div className="flex flex-col gap-2" suppressHydrationWarning aria-label={`${left.days} days ${left.hours} hours ${left.minutes} minutes to go`}>
      {(today || tomorrow || soon) && (
        <span className="self-start rounded-full bg-brass/15 px-2.5 py-0.5 text-[12px] font-semibold uppercase tracking-[0.14em] text-brass-dark">
          {soon ? 'Starting soon' : today ? 'Today' : 'Tomorrow'}
        </span>
      )}
      <div className="flex items-stretch gap-1.5" aria-hidden="true">
        {units.map(([label, n], i) => (
          <div key={label} className="flex items-center gap-1.5">
            <div
              className={cn(
                'flex min-w-[52px] flex-col items-center rounded-lg bg-midnight px-2 py-1.5 text-ivory shadow-[inset_0_-2px_0_rgb(0_0_0/.25)]',
                soon && 'ring-2 ring-brass ring-offset-1 ring-offset-white',
              )}
            >
              <span key={`${label}-${n}`} className="cd-tick font-display text-[22px] font-semibold leading-none tabular-nums" suppressHydrationWarning>
                {label === 'days' ? n : pad(n)}
              </span>
              <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-ivory/60">{label}</span>
            </div>
            {i < units.length - 1 && <span className="font-display text-lg font-semibold text-brass-dark">:</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Rings({ left, dark }: { left: Left; dark?: boolean }) {
  // Each ring shows how much of that unit is left: days out of a week
  // (full beyond a week), hours of a day, minutes and seconds of the next.
  const units: [string, number, number][] = [
    ['Days', left.days, Math.min(left.days / 7, 1)],
    ['Hours', left.hours, left.hours / 24],
    ['Minutes', left.minutes, left.minutes / 60],
    ['Seconds', left.seconds, left.seconds / 60],
  ];
  const R = 42;
  const C = 2 * Math.PI * R;
  return (
    <div className="flex justify-center gap-3 sm:gap-8" suppressHydrationWarning aria-label={`${left.days} days ${left.hours} hours ${left.minutes} minutes to go`}>
      {units.map(([label, n, frac]) => (
        <div key={label} className="flex flex-col items-center gap-2" aria-hidden="true">
          <div className="relative h-[66px] w-[66px] sm:h-[104px] sm:w-[104px]">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle cx="50" cy="50" r={R} fill={dark ? 'rgb(255 255 255 / .06)' : 'rgb(14 30 69 / .06)'} stroke={dark ? 'rgb(255 255 255 / .14)' : 'rgb(14 30 69 / .12)'} strokeWidth="6" />
              <circle
                cx="50"
                cy="50"
                r={R}
                fill="none"
                className="stroke-brass transition-[stroke-dashoffset] duration-700 ease-out"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={C}
                strokeDashoffset={C * (1 - frac)}
              />
            </svg>
            <span className={cn('absolute inset-0 flex items-center justify-center font-display text-[24px] font-semibold tabular-nums sm:text-[38px]', dark ? 'text-ivory' : 'text-midnight')}>
              <span key={`${label}-${n}`} className="cd-tick" suppressHydrationWarning>
                {label === 'Days' ? n : pad(n)}
              </span>
            </span>
          </div>
          <span className={cn('text-[10px] font-semibold uppercase tracking-[0.14em] sm:text-[12px] sm:tracking-[0.18em]', dark ? 'text-ivory/70' : 'text-ink-soft')}>{label}</span>
        </div>
      ))}
    </div>
  );
}
