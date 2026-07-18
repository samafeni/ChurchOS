'use client';

import { useEffect, useState } from 'react';

function timeRemaining(target: string) {
  const diffMs = new Date(target).getTime() - Date.now();
  if (diffMs <= 0) return null;
  const days = Math.floor(diffMs / 86_400_000);
  const hours = Math.floor((diffMs % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diffMs % 3_600_000) / 60_000);
  return { days, hours, minutes };
}

// "Live timer on every event card" (§6.6) — ticks client-side only; the
// server-rendered first paint shows the static computed value so there's
// no layout flash while JS hydrates.
export function Countdown({ startsAt }: { startsAt: string }) {
  const [remaining, setRemaining] = useState(() => timeRemaining(startsAt));

  useEffect(() => {
    const interval = setInterval(() => setRemaining(timeRemaining(startsAt)), 60_000);
    return () => clearInterval(interval);
  }, [startsAt]);

  if (!remaining) return <span>Happening now</span>;
  if (remaining.days > 0) return <span>{remaining.days}d {remaining.hours}h to go</span>;
  if (remaining.hours > 0) return <span>{remaining.hours}h {remaining.minutes}m to go</span>;
  return <span>{remaining.minutes}m to go</span>;
}
