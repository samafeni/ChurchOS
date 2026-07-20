'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Container, Card, CardBody, Input, Textarea, Select, Button } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

const TYPE_OPTIONS = ['SUNDAY', 'CONVENTION', 'OUTREACH', 'PRAYER_NIGHT', 'TONGUES_AND_DECLARATION', 'BIBLE_STUDY', 'MIDWEEK', 'OTHER'].map(
  (v) => ({ value: v, label: v.replace(/_/g, ' ') }),
);
const FORMAT_OPTIONS = [
  { value: 'IN_PERSON', label: 'In Person' },
  { value: 'ONLINE', label: 'Online' },
  { value: 'HYBRID', label: 'Hybrid' },
];

export default function NewEventPage() {
  const { portalFetch } = usePortalApi();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setIsSubmitting(true);

    try {
      const created = await portalFetch<{ id: string }>('/events', {
        method: 'POST',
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
      router.push(`/admin/events/${created.id}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Container className="py-8">
      <div className="mx-auto max-w-lg">
        <h1 className="font-display text-2xl font-semibold text-ink">Add Event</h1>

        <Card className="mt-6">
          <CardBody>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <Input name="title" label="Title" required />
              <Select name="type" label="Type" options={TYPE_OPTIONS} required />
              <Select name="format" label="Format" options={FORMAT_OPTIONS} required />
              <Textarea name="description" label="Description" />
              <Input name="startsAt" type="datetime-local" label="Starts at" required />
              <Input name="endsAt" type="datetime-local" label="Ends at" required />
              <Input name="venue" label="Venue" />
              <Input name="onlineJoinLink" label="Online join link" />
              <Input name="capacity" type="number" label="Capacity (optional)" />
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" name="waitlistEnabled" className="h-4 w-4 rounded border-ink/20" />
                Enable waitlist once full
              </label>

              <div className="flex gap-3">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating…' : 'Create Event'}
                </Button>
                <Button type="button" intent="secondary" onClick={() => router.push('/admin/events')}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      </div>
    </Container>
  );
}
