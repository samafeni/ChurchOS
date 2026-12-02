import Link from 'next/link';
import { Calendar, Video, MapPin } from 'lucide-react';
import { Container, Card, CardBody, EmptyState, Badge } from '@/components/ui';
import { serverFetch } from '@/lib/server-api';
import type { EventSummary } from '@churchos/shared-types';

function formatEventTime(startsAt: string) {
  return new Date(startsAt).toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export async function UpcomingEventsSection() {
  const events = await serverFetch<EventSummary[]>('/events?limit=3', []);

  return (
    <Container className="py-12">
      <h2 className="mb-4 font-display text-2xl font-semibold text-ink uppercase tracking-[0.01em]">Upcoming Events</h2>
      {events.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-8 w-8 text-ink-faint" />}
          title="No upcoming events yet"
          description="New events appear here as soon as they're published."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          {events.map((event) => (
            <Link key={event.id} href={`/events/${event.id}`}>
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardBody className="flex flex-col gap-2">
                  <Badge tone="navy">{formatEventTime(event.startsAt)}</Badge>
                  <p className="font-display text-[21px] font-semibold text-ink">{event.title}</p>
                  <p className="flex items-center gap-1.5 text-[15px] text-ink-soft">
                    {event.format === 'ONLINE' ? (
                      <Video className="h-4 w-4" aria-hidden />
                    ) : (
                      <MapPin className="h-4 w-4" aria-hidden />
                    )}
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
