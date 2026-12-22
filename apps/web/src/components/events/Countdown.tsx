'use client';

import { useEffect, useState } from 'react';

function timeRemaining(target: string) {
  const diffMs = new Date(target).getTime() - Date.now();
  if (diffMs <= 0) return null;
  const days = Math.floor(diffMs / 86_400_000);
  const hours = Math.floor((diffMs % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diffMs % 3_600_000) / 60_000);
  const seconds = Math.floor((diffMs % 60_000) / 1000);
  return { days, hours, minutes, seconds };
}

// "Live timer on every event card" (§6.6) — ticks client-side only; the
// server-rendered first paint shows the static computed value so there's
// no layout flash while JS hydrates.
export function Countdown({ startsAt }: { startsAt: string }) {
  const [remaining, setRemaining] = useState(() => timeRemaining(startsAt));

  useEffect(() => {
    const interval = setInterval(() => setRemaining(timeRemaining(startsAt)), 1000);
    return () => clearInterval(interval);
  }, [startsAt]);

  if (!remaining) return <span>Happening now</span>;
  const pad = (n: number) => String(n).padStart(2, '0');
  // Ticks every second: 2d 04h 12m 09s to go.
  return (
    <span className="tabular-nums" suppressHydrationWarning>
      {remaining.days > 0 && `${remaining.days}d `}
      {pad(remaining.hours)}h {pad(remaining.minutes)}m {pad(remaining.seconds)}s to go
    </span>
  );
}
