'use client';

import { useConfirm } from '@/components/ui/ConfirmDialog';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Container, Card, CardHeader, CardBody, Input, Textarea, Select, Button, Badge, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { formatDate } from '@/lib/format';

interface AdminEventDetail {
  id: string;
  title: string;
  type: string;
  format: string;
  description: string | null;
  startsAt: string;
  endsAt: string;
  venue: string | null;
  onlineJoinLink: string | null;
  capacity: number | null;
  waitlistEnabled: boolean;
  publishState: string;
  cancelledAt: string | null;
}

interface Rsvp {
  id: string;
  guestName: string | null;
  guestEmail: string | null;
  guestCount: number;
  status: string;
  personId: string | null;
}

const TYPE_OPTIONS = ['SUNDAY', 'CONVENTION', 'OUTREACH', 'PRAYER_NIGHT', 'TONGUES_AND_DECLARATION', 'BIBLE_STUDY', 'MIDWEEK', 'OTHER'].map(
  (v) => ({ value: v, label: v.replace(/_/g, ' ') }),
);
const FORMAT_OPTIONS = [
  { value: 'IN_PERSON', label: 'In Person' },
  { value: 'ONLINE', label: 'Online' },
  { value: 'HYBRID', label: 'Hybrid' },
];
const PUBLISH_OPTIONS = [
  { value: 'WEBSITE_ONLY', label: 'Website Only' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'SENT', label: 'Send Now' },
];

function toDatetimeLocal(iso: string): string {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function AdminEventDetailPage() {
  const ask = useConfirm();
  const { id } = useParams<{ id: string }>();
  const { portalFetch } = usePortalApi();

  const [event, setEvent] = useState<AdminEventDetail | null>(null);
  const [rsvps, setRsvps] = useState<Rsvp[] | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    const [eventData, rsvpData] = await Promise.all([
      portalFetch<AdminEventDetail>(`/events/${id}`),
      portalFetch<Rsvp[]>(`/events/${id}/rsvps`),
    ]);
    setEvent(eventData);
    setRsvps(rsvpData);
  }, [portalFetch, id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(event_: FormEvent<HTMLFormElement>) {
    event_.preventDefault();
    setSaved(false);
    const formData = new FormData(event_.currentTarget);
    await portalFetch(`/events/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        title: formData.get('title'),
        type: formData.get('type'),
        format: formData.get('format'),
        description: formData.get('description') || undefined,
        startsAt: new Date(formData.get('startsAt') as string).toISOString(),
        endsAt: new Date(formData.get('endsAt') as string).toISOString(),
        venue: formData.get('venue') || undefined,
        onlineJoinLink: formData.get('onlineJoinLink') || undefined,
        capacity: formData.get('capacity') ? Number(formData.get('capacity')) : undefined,
        waitlistEnabled: formData.get('waitlistEnabled') === 'on',
      }),
    });
    setSaved(true);
    await load();
  }

  async function handlePublish(publishState: string) {
    await portalFetch(`/events/${id}/publish`, { method: 'POST', body: JSON.stringify({ publishState }) });
    await load();
  }

  async function handleCancel() {
    if (!(await ask({ title: 'Cancel this event?', impact: 'It comes off the website and everyone who booked a place is told by email and in their portal.', confirmLabel: 'Cancel event' }))) return;
    await portalFetch(`/events/${id}/cancel`, { method: 'POST' });
    await load();
  }

  async function handlePostpone(event_: FormEvent<HTMLFormElement>) {
    event_.preventDefault();
    const form = event_.currentTarget;
    const formData = new FormData(form);
    const newDate = formData.get('newDate') as string;
    await portalFetch(`/events/${id}/postpone`, {
      method: 'POST',
      body: JSON.stringify({
        reason: formData.get('reason') || undefined,
        newDate: newDate ? new Date(newDate).toISOString() : undefined,
        isTbc: formData.get('isTbc') === 'on',
      }),
    });
    form.reset();
    await load();
  }

  if (!event || !rsvps) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading event" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">{event.title}</h1>
          <Badge tone={event.cancelledAt ? 'red' : 'neutral'} className="mt-2">
            {event.cancelledAt ? 'Cancelled' : event.publishState.replace(/_/g, ' ')}
          </Badge>
        </div>
        {!event.cancelledAt && (
          <div className="flex gap-2">
            {PUBLISH_OPTIONS.map((option) => (
              <Button key={option.value} intent="secondary" size="sm" onClick={() => handlePublish(option.value)}>
                {option.label}
              </Button>
            ))}
            <Button intent="danger" size="sm" onClick={handleCancel}>
              Cancel Event
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Details</h2>
        </CardHeader>
        <CardBody>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input name="title" label="Title" defaultValue={event.title} required />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select name="type" label="Type" options={TYPE_OPTIONS} defaultValue={event.type} />
              <Select name="format" label="Format" options={FORMAT_OPTIONS} defaultValue={event.format} />
            </div>
            <Textarea name="description" label="Description" defaultValue={event.description ?? ''} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input name="startsAt" type="datetime-local" label="Starts at" defaultValue={toDatetimeLocal(event.startsAt)} required />
              <Input name="endsAt" type="datetime-local" label="Ends at" defaultValue={toDatetimeLocal(event.endsAt)} required />
            </div>
            <Input name="venue" label="Venue" defaultValue={event.venue ?? ''} />
            <Input name="onlineJoinLink" label="Online join link" defaultValue={event.onlineJoinLink ?? ''} />
            <Input name="capacity" type="number" label="Capacity (optional)" defaultValue={event.capacity ?? ''} />
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="waitlistEnabled" defaultChecked={event.waitlistEnabled} className="h-4 w-4 rounded border-ink/20" />
              Enable waitlist once full
            </label>
            {saved && <p className="text-sm text-green-700">Saved.</p>}
            <div>
              <Button type="submit">Save Changes</Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Postpone</h2>
        </CardHeader>
        <CardBody>
          <form onSubmit={handlePostpone} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input name="reason" label="Reason (optional)" />
            <Input name="newDate" type="datetime-local" label="New date (optional)" />
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="isTbc" className="h-4 w-4 rounded border-ink/20" />
              Date to be confirmed
            </label>
            <div className="sm:col-span-2">
              <Button type="submit" intent="secondary">
                Postpone Event
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">RSVPs ({rsvps.length})</h2>
        </CardHeader>
        <CardBody>
          {rsvps.length === 0 ? (
            <p className="text-sm text-ink-soft">No RSVPs yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {rsvps.map((rsvp) => (
                <li key={rsvp.id} className="flex items-center justify-between rounded-md border border-ink/10 p-2 text-sm">
                  <span>{rsvp.guestName ?? 'Portal member'} {rsvp.guestEmail && `· ${rsvp.guestEmail}`}</span>
                  <Badge>{rsvp.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </Container>
  );
}
