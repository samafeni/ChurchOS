// UK (Europe/London) wall-clock helpers. The church works in UK time; the
// database stores UTC.

export function londonOffsetMs(at: Date): number {
  const part = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', timeZoneName: 'shortOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')?.value;
  const match = part?.match(/GMT([+-]\d+)?/);
  return match?.[1] ? Number(match[1]) * 60 * 60 * 1000 : 0;
}

/** UTC instant for a UK date ("2026-12-08") and time ("10:00"). */
export function londonToUtc(date: string, time: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const naive = new Date(Date.UTC(y, m - 1, d, hh, mm));
  return new Date(naive.getTime() - londonOffsetMs(naive));
}

/** UK date (YYYY-MM-DD) and weekday (0 = Sunday) of an instant. */
export function londonDate(at: Date): { date: string; weekday: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  return { date: `${parts.year}-${parts.month}-${parts.day}`, weekday };
}

/** "Tuesday 08/12/2026, 10:00" in UK time. */
export function londonLabel(at: Date): string {
  return at.toLocaleString('en-GB', {
    timeZone: 'Europe/London', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}
