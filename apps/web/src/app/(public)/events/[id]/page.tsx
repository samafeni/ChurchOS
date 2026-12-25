import { notFound } from 'next/navigation';
import { Calendar, MapPin, Video } from 'lucide-react';
import { Container, Card, CardBody } from '@/components/ui';
import { Countdown } from '@/components/events/Countdown';
import { ShareLinks } from '@/components/events/ShareLinks';
import { RsvpForm } from '@/components/events/RsvpForm';
import { OnlineCaptureForm } from '@/components/events/OnlineCaptureForm';
import { serverFetch } from '@/lib/server-api';
import { churchProfile } from '@/lib/church-profile';
import { church } from '@churchos/church-config';

interface EventDetail {
  id: string;
  title: string;
  description: string | null;
  type: string;
  format: 'IN_PERSON' | 'ONLINE' | 'HYBRID';
  startsAt: string;
  endsAt: string;
  venue: string | null;
  requiresPreCapture: boolean;
}

export async function generateMetadata({ params }: { params: { id: string } }) {
  const event = await serverFetch<EventDetail | null>(`/events/${params.id}`, null);
  return { title: event ? `${event.title} — ${church.name}` : `Event — ${church.name}` };
}

export default async function EventDetailPage({ params }: { params: { id: string } }) {
  const event = await serverFetch<EventDetail | null>(`/events/${params.id}`, null);
  if (!event) notFound();

  const pageUrl = `${church.siteUrl}/events/${event.id}`;
  const isOnline = event.format === 'ONLINE';

  return (
    <Container className="py-14 md:py-20">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-[40px] font-semibold leading-tight text-midnight md:text-[52px] uppercase tracking-[0.01em]">{event.title}</h1>

        <div className="mt-3 flex flex-col gap-1 text-ink-soft">
          <p className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4" />
            {new Date(event.startsAt).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}
          </p>
          <p className="flex items-center gap-1.5">
            {isOnline ? <Video className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
            {isOnline ? 'Online' : (event.venue ?? churchProfile.address)}
          </p>
        </div>

        <div className="mt-8 rounded-[24px] border border-ivory-line bg-white px-4 py-7">
          <Countdown startsAt={event.startsAt} variant="rings" />
        </div>

        <div className="mt-4">
          <ShareLinks url={pageUrl} title={event.title} />
        </div>

        {event.description && (
          <Card className="mt-6">
            <CardBody>
              <p className="whitespace-pre-line text-ink-soft">{event.description}</p>
            </CardBody>
          </Card>
        )}

        <div className="mt-8">
          <h2 className="mb-3 font-display text-2xl font-semibold text-midnight uppercase tracking-[0.01em]">
            {isOnline && event.requiresPreCapture ? 'Get the join link' : 'RSVP'}
          </h2>
          {isOnline && event.requiresPreCapture ? <OnlineCaptureForm eventId={event.id} /> : <RsvpForm eventId={event.id} />}
        </div>
      </div>
    </Container>
  );
}
