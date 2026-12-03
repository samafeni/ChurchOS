import Link from 'next/link';

// Slow-running announcement line under the header. Hard-coded for now; it
// can read from an admin-managed announcements list later. Pauses on hover
// and stands still for visitors who prefer reduced motion.
const ITEMS: { text: string; href?: string }[] = [
  { text: 'Sundays: Solemn Service 10am · Celebration Service 11am', href: '/im-new' },
  { text: 'Sunday School from 11am' },
  { text: 'Wednesday Bible Study 7pm, online' },
  { text: 'Clean Carlisle: 3rd Saturday of the month, 2–4pm', href: '/clean-carlisle' },
  { text: 'Revival Tent: last Saturday of the month, 6–9pm, on site and online', href: '/events' },
  { text: 'Botcherby Community Centre, Victoria Road, CA1 2UE' },
];

function Row({ hidden = false }: { hidden?: boolean }) {
  return (
    <ul className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {ITEMS.map((item) => (
        <li key={item.text} className="flex items-center">
          {item.href && !hidden ? (
            <Link href={item.href} className="whitespace-nowrap px-6 hover:text-ivory">
              {item.text}
            </Link>
          ) : (
            <span className="whitespace-nowrap px-6">{item.text}</span>
          )}
          <span aria-hidden className="h-1 w-1 rotate-45 bg-brass" />
        </li>
      ))}
    </ul>
  );
}

export function AnnouncementTicker() {
  return (
    <div className="ticker relative overflow-hidden border-b border-ivory/10 bg-midnight-ink/80 text-[14px] tracking-[0.04em] text-brass-light backdrop-blur" aria-label="Announcements">
      <div className="ticker-track flex w-max py-2.5">
        <Row />
        <Row hidden />
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-midnight-ink to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-midnight-ink to-transparent" />
    </div>
  );
}
