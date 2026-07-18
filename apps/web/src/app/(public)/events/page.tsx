import Link from 'next/link';
import { Calendar, Video, MapPin } from 'lucide-react';
import { Container, Card, CardBody, Badge, EmptyState } from '@/components/ui';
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
    <Container className="py-12">
      <h1 className="font-display text-3xl font-semibold text-ink">Events</h1>
      <p className="mt-2 text-ink-soft">Everything happening at RCCG Carlisle — in person and online.</p>

      {events.length === 0 ? (
        <div className="mt-8">
          <EmptyState icon={<Calendar className="h-8 w-8 text-ink-faint" />} title="No upcoming events yet" />
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <Link key={event.id} href={`/events/${event.id}`}>
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardBody className="flex flex-col gap-2">
                  <Badge tone="gold">
                    <Countdown startsAt={event.startsAt} />
                  </Badge>
                  <p className="font-display text-lg font-semibold text-ink">{event.title}</p>
                  <p className="text-sm text-ink-soft">{formatEventTime(event.startsAt)}</p>
                  <p className="flex items-center gap-1.5 text-sm text-ink-soft">
                    {event.format === 'ONLINE' ? <Video className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
                    {event.format === 'ONLINE' ? 'Online' : (event.venue ?? 'In person')}
                  </p>
                </CardBody>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </Container>
  );
}
