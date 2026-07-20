'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Container, Card, Button, Badge, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { formatDate } from '@/lib/format';

interface AdminEvent {
  id: string;
  title: string;
  type: string;
  startsAt: string;
  publishState: string;
  cancelledAt: string | null;
  _count: { rsvps: number };
}

const PUBLISH_TONE: Record<string, 'neutral' | 'green' | 'gold'> = {
  DRAFT: 'neutral',
  WEBSITE_ONLY: 'gold',
  SCHEDULED: 'gold',
  SENT: 'green',
};

export default function AdminEventsPage() {
  const { portalFetch } = usePortalApi();
  const [events, setEvents] = useState<AdminEvent[] | null>(null);

  useEffect(() => {
    portalFetch<AdminEvent[]>('/events').then(setEvents);
  }, [portalFetch]);

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-ink">Events</h1>
        <Link href="/admin/events/new">
          <Button>Add Event</Button>
        </Link>
      </div>

      {!events ? (
        <div className="flex justify-center py-16">
          <Spinner label="Loading events" />
        </div>
      ) : events.length === 0 ? (
        <EmptyState title="No events yet" description="Add an event to get it onto the church calendar." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ink/10 text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">RSVPs</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id} className="border-b border-ink/5 last:border-0 hover:bg-navy-50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/events/${event.id}`} className="font-medium text-ink">
                      {event.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{event.type}</td>
                  <td className="px-4 py-3 text-ink-soft">{formatDate(event.startsAt)}</td>
                  <td className="px-4 py-3">
                    <Badge tone={event.cancelledAt ? 'red' : PUBLISH_TONE[event.publishState]}>
                      {event.cancelledAt ? 'Cancelled' : event.publishState.replace(/_/g, ' ')}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{event._count.rsvps}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </Container>
  );
}
