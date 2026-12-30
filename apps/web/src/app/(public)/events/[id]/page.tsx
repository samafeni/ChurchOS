import { notFound } from 'next/navigation';
import { Calendar, MapPin, Video } from 'lucide-react';
import { Container, Card, CardBody } from '@/components/ui';
import { Countdown } from '@/components/events/Countdown';
import { ShareLinks } from '@/components/events/ShareLinks';
import { RsvpForm } from '@/components/events/RsvpForm';
import { OnlineCaptureForm } from '@/components/events/OnlineCaptureForm';
import { serverFetch } from '@/lib/server-api';
import { churchProfile } from '@/lib/church-profile';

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
  onlineJoinLink?: string | null;
}

export async function generateMetadata({ params }: { params: { id: string } }) {
  const event = await serverFetch<EventDetail | null>(`/events/${params.id}`, null);
  return { title: event ? `${event.title} — RCCG Carlisle Prayer Chapel` : 'Event — RCCG Carlisle Prayer Chapel' };
}

export default async function EventDetailPage({ params }: { params: { id: string } }) {
  const event = await serverFetch<EventDetail | null>(`/events/${params.id}`, null);
  if (!event) notFound();

  const pageUrl = `https://rccgcarlisle.org/events/${event.id}`;
  const isOnline = event.format === 'ONLINE';
  const joinLink = event.format !== 'IN_PERSON' ? event.onlineJoinLink ?? null : null;
  const onYouTube = Boolean(joinLink && /youtube\.com|youtu\.be/.test(joinLink));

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
            {isOnline ? (onYouTube ? 'Online on YouTube' : 'Online on Microsoft Teams') : (event.venue ?? churchProfile.address)}
            {!isOnline && onYouTube ? ' · and live on YouTube' : ''}
          </p>
        </div>

        <div className="mt-8 rounded-[24px] border border-ivory-line bg-white px-4 py-7">
          <Countdown startsAt={event.startsAt} variant="rings" />
        </div>

        {joinLink && (
          <a
            href={joinLink}
            target="_blank"
            rel="noopener noreferrer"
            className={`mt-6 flex h-14 items-center justify-center gap-2 rounded-full px-6 text-[17px] font-semibold text-white shadow-lg ${onYouTube ? 'bg-[#FF0000] hover:bg-[#d90000]' : 'bg-[#5059C9] hover:bg-[#444BB0]'}`}
          >
            <Video className="h-5 w-5" aria-hidden /> {onYouTube ? 'Watch live on YouTube' : 'Join on Microsoft Teams'}
          </a>
        )}
        {joinLink && (
          <p className="mt-2 text-center text-sm text-ink-soft">
            {onYouTube ? 'The service is streamed live; the button works once it starts.' : 'Please join with your full name so we can welcome you and record attendance.'}
          </p>
        )}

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
