import Link from 'next/link';
import { Calendar, Video, MapPin } from 'lucide-react';
import { Card, CardBody, EmptyState } from '@/components/ui';
import { PageHero, Accent } from '@/components/layout/PageHero';
import { Countdown } from '@/components/events/Countdown';
import { serverFetch } from '@/lib/server-api';
import type { EventSummary } from '@churchos/shared-types';

export const metadata = { title: 'Events — RCCG Carlisle Prayer Chapel' };

function formatEventTime(startsAt: string) {
  return new Date(startsAt).toLocaleString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default async function EventsPage() {
  const events = await serverFetch<EventSummary[]>('/events?limit=50', []);

  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="EVENTS"
        title={<>What&apos;s <Accent>coming up.</Accent></>}
        lede="Everything happening at RCCG Carlisle Prayer Chapel, in person and online."
        image={{ src: '/images/hero-lake.jpg', alt: 'The church family together at the summer outing in the Lake District', position: 'center 55%' }}
      />
      <div className="mx-auto max-w-7xl px-5 py-14 md:px-8 md:py-20">

      {events.length === 0 ? (
        <div>
          <EmptyState icon={<Calendar className="h-8 w-8 text-brass-dark" />} title="No upcoming events just yet" description="Join our WhatsApp community to hear about new events first." />
        </div>
      ) : (
        <>
        {/* The next event, with the big ring countdown. */}
        <Link href={`/events/${events[0].id}`} className="group mb-10 block overflow-hidden rounded-[28px] bg-midnight px-6 py-10 text-ivory shadow-[0_40px_80px_-50px_rgba(14,30,69,.7)] md:px-12">
          <div className="flex flex-col items-center gap-6 text-center">
            <span className="text-[12px] font-semibold uppercase tracking-[0.22em] text-brass-light">Next up</span>
            <p className="font-display text-3xl font-semibold uppercase tracking-[0.01em] md:text-4xl">{events[0].title}</p>
            <p className="-mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[15px] text-ivory/75">
              <span>{formatEventTime(events[0].startsAt)}</span>
              <span className="flex items-center gap-1.5">
                {events[0].format === 'ONLINE' ? <Video className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
                {events[0].format === 'ONLINE' ? 'Online' : (events[0].venue ?? 'In person')}
              </span>
            </p>
            <Countdown startsAt={events[0].startsAt} variant="rings" dark />
            <span className="rounded-full border border-ivory/25 px-5 py-2 text-[15px] font-medium transition group-hover:border-brass-light group-hover:text-brass-light">See details</span>
          </div>
        </Link>
        {events.length > 1 && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.slice(1).map((event) => (
            <Link key={event.id} href={`/events/${event.id}`}>
              <Card className="h-full transition hover:-translate-y-1 hover:shadow-[0_30px_60px_-40px_rgba(14,30,69,.45)]">
                <CardBody className="flex flex-col gap-3 p-7">
                  <Countdown startsAt={event.startsAt} />
                  <p className="font-display text-2xl font-semibold text-midnight uppercase tracking-[0.01em]">{event.title}</p>
                  <p className="text-[15px] text-ink-soft">{formatEventTime(event.startsAt)}</p>
                  <p className="flex items-center gap-1.5 text-[15px] text-ink-soft">
                    {event.format === 'ONLINE' ? <Video className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
                    {event.format === 'ONLINE' ? 'Online' : (event.venue ?? 'In person')}
                  </p>
                </CardBody>
              </Card>
            </Link>
          ))}
        </div>
        )}
        </>
      )}
      </div>
    </main>
  );
}
