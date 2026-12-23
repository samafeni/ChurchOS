'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react';

export interface Slot {
  startsAt: string;
  label: string;
}

const TZ = 'Europe/London';
// YYYY-MM-DD for a moment, as the date it falls on in the UK.
const ukKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const ukTime = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
const longDay = (key: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${key}T12:00:00Z`)).replace(',', '');
const monthTitle = (y: number, m: number) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(y, m, 1)));
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Book time with the pastor: a month calendar where only days with free
// times can be picked; choosing a day pops its times out underneath.
export function SlotCalendar({ slots, chosen, onChoose }: { slots: Slot[]; chosen: string; onChoose: (iso: string) => void }) {
  const byDay = useMemo(() => {
    const m = new Map<string, Slot[]>();
    for (const s of slots) {
      const k = ukKey(new Date(s.startsAt));
      m.set(k, [...(m.get(k) ?? []), s]);
    }
    return m;
  }, [slots]);
  const firstKey = useMemo(() => [...byDay.keys()].sort()[0], [byDay]);
  const lastKey = useMemo(() => [...byDay.keys()].sort().pop(), [byDay]);

  const [day, setDay] = useState<string | null>(null);
  const [view, setView] = useState(() => {
    const k = firstKey ?? ukKey(new Date());
    return { y: Number(k.slice(0, 4)), m: Number(k.slice(5, 7)) - 1 };
  });
  // If the chosen time disappears (taken by someone else), clear the day too.
  useEffect(() => {
    if (day && !byDay.has(day)) setDay(null);
  }, [byDay, day]);

  const today = ukKey(new Date());
  const firstOfMonth = new Date(Date.UTC(view.y, view.m, 1));
  const lead = (firstOfMonth.getUTCDay() + 6) % 7; // Monday first
  const daysInMonth = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${view.y}-${String(view.m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`),
  ];
  const monthKey = `${view.y}-${String(view.m + 1).padStart(2, '0')}`;
  const canPrev = !!firstKey && monthKey > firstKey.slice(0, 7);
  const canNext = !!lastKey && monthKey < lastKey.slice(0, 7);
  const shift = (n: number) => setView((v) => {
    const d = new Date(Date.UTC(v.y, v.m + n, 1));
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
  });

  const times = day ? byDay.get(day) ?? [] : [];

  return (
    <div className="rounded-2xl border border-ivory-line bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <button type="button" onClick={() => shift(-1)} disabled={!canPrev} aria-label="Previous month" className="flex h-9 w-9 items-center justify-center rounded-full text-midnight hover:bg-ivory disabled:opacity-25">
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <p className="font-display text-[18px] font-semibold text-midnight" aria-live="polite">{monthTitle(view.y, view.m)}</p>
        <button type="button" onClick={() => shift(1)} disabled={!canNext} aria-label="Next month" className="flex h-9 w-9 items-center justify-center rounded-full text-midnight hover:bg-ivory disabled:opacity-25">
          <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center" role="grid">
        {WEEKDAYS.map((w) => (
          <span key={w} className="pb-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">{w}</span>
        ))}
        {cells.map((k, i) => {
          if (!k) return <span key={`e${i}`} />;
          const open = byDay.has(k);
          const selected = k === day;
          const n = Number(k.slice(8));
          return (
            <button
              key={k}
              type="button"
              disabled={!open}
              aria-pressed={selected}
              aria-label={open ? `${longDay(k)}, ${byDay.get(k)!.length} times free` : `${longDay(k)}, no times`}
              onClick={() => setDay(k)}
              className={`relative mx-auto flex h-10 w-10 items-center justify-center rounded-full text-[15px] transition ${
                selected
                  ? 'bg-midnight font-semibold text-white'
                  : open
                    ? 'bg-brass/15 font-semibold text-midnight ring-1 ring-brass/50 hover:bg-brass/30'
                    : 'text-ink-faint'
              } ${k === today && !selected ? 'underline decoration-brass underline-offset-4' : ''}`}
            >
              {n}
              {open && !selected && <span aria-hidden className="absolute bottom-1 h-1 w-1 rounded-full bg-brass" />}
            </button>
          );
        })}
      </div>

      <div className="mt-4 border-t border-ivory-line pt-4">
        {!day ? (
          <p className="flex items-center gap-2 text-[15px] text-ink-soft">
            <span className="inline-block h-3 w-3 rounded-full bg-brass/40 ring-1 ring-brass/60" aria-hidden /> Pick a highlighted date to see the free times.
          </p>
        ) : (
          <div className="motion-safe:animate-[toast-in_200ms_ease-out]">
            <p className="mb-2 flex items-center gap-2 font-semibold text-midnight">
              <Clock className="h-4 w-4 text-brass-dark" aria-hidden /> {longDay(day)}
            </p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {times.map((s) => (
                <button
                  key={s.startsAt}
                  type="button"
                  aria-pressed={chosen === s.startsAt}
                  onClick={() => onChoose(s.startsAt)}
                  className={`rounded-xl border px-3 py-2.5 text-[15px] font-medium transition ${
                    chosen === s.startsAt ? 'border-midnight bg-midnight text-white' : 'border-ivory-line bg-ivory text-ink hover:border-midnight'
                  }`}
                >
                  {ukTime(s.startsAt)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export const chosenLabel = (iso: string) => `${longDay(ukKey(new Date(iso)))} at ${ukTime(iso)}`;
