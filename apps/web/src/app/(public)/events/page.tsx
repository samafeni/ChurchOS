import Link from 'next/link';
import { Calendar, Video, MapPin } from 'lucide-react';
import { Card, CardBody, Badge, EmptyState } from '@/components/ui';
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
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <Link key={event.id} href={`/events/${event.id}`}>
              <Card className="h-full transition hover:-translate-y-1 hover:shadow-[0_30px_60px_-40px_rgba(14,30,69,.45)]">
                <CardBody className="flex flex-col gap-3 p-7">
                  <Badge tone="gold">
                    <Countdown startsAt={event.startsAt} />
                  </Badge>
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
      </div>
    </main>
  );
}
